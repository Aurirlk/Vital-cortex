/* ============================================================================
 * 真实后端适配器（HealthApiAdapter 的 HTTP 实现）
 *
 * 语义基线：全部对齐旧 Vue 端（personal-heath-view）与后端 Java 源码，
 * 只允许改表现层，不允许改业务含义。
 *
 *   - 登录：POST /user/login { userAccount, userPwd }（后端 UserLoginDTO 就这两个字段）
 *   - 体征：POST /user-health/queryUser（分页，UserHealthVO 含 name/unit/valueRange）
 *           注意：GET /user-health/daysQuery/{day} 返回的是 ChartVO{name,count}，
 *           是「每天记录条数」趋势，**不是**体征明细，禁止拿来当体征卡数据。
 *   - 随访：GET /followup/task/patient/{patientId}，status 为 0/1/2/3 四态
 *   - 打卡：POST /followup/checkin { taskId, content }（FollowupRecord 字段）
 *   - 报告：后端无列表接口；上传走 POST /pdf/parse，档案下载走 GET /report/health-pdf
 * ==========================================================================*/

import { http, authStore, API_BASE } from "./http";
import { streamChat } from "./sse";
import { BUILTIN_PRESETS } from "./presets";
import { evaluateLocalTriage } from "./triageEngine";
import type * as Contract from "./apiContract";
import type {
  FollowupCategory,
  FollowupRecord,
  FollowupStatus,
  FollowupTask,
  HealthApiAdapter,
  LabReport,
  PdfParseResult,
  ProcedurePreset,
  TriageEvaluateRequest,
  TriageEvaluateResult,
  UserProfile,
  VitalMetric,
} from "./apiContract";

/* ---------------------------- 后端原始类型 ---------------------------- */

export interface AiConversation {
  id: number;
  userId?: number;
  title?: string;
  agentType?: string;
  messageCount?: number;
  lastMessageTime?: string;
  createTime?: string;
  updateTime?: string;
}

export interface AiChatRecord {
  id: number;
  conversationId?: number;
  userId?: number;
  role: "user" | "assistant" | string;
  content: string;
  agentType?: string;
  createTime?: string;
}

interface RawFollowupTask {
  id: number;
  patientId?: number;
  doctorId?: number;
  title?: string;
  description?: string;
  taskType?: string;
  dueDate?: string;
  status?: number;
  createTime?: string;
  doctorName?: string;
  patientName?: string;
}

/** UserHealthVO：UserHealth(id,userId,healthModelConfigId,value,createTime)
 *  + name/unit/symbol/valueRange */
interface RawUserHealthRecord {
  id?: number;
  userId?: number;
  healthModelConfigId?: number;
  value?: string | number;
  createTime?: string;
  name?: string;
  unit?: string;
  symbol?: string;
  valueRange?: string | null;
}

interface RawHealthModel {
  id: number;
  name?: string;
  unit?: string;
  symbol?: string;
  valueRange?: string;
  isGlobal?: boolean;
}

/* ---------------------------- 归一化 ---------------------------- */

/** 旧 Followup.vue 的 getTaskIcon 支持 5 类，缺一类就是语义丢失 */
const TASK_TYPE_MAP: Record<string, FollowupCategory> = {
  indicator: "indicator",
  medication: "medication",
  appointment: "appointment",
  exercise: "exercise",
  diet: "diet",
  指标: "indicator",
  用药: "medication",
  复诊: "appointment",
  运动: "exercise",
  饮食: "diet",
};

/**
 * 任务状态映射：严格保留四态（旧 UI 文案：待开始/进行中/已完成/已逾期）。
 * 之前压成 pending/completed 两态，导致「已逾期」在界面上彻底消失。
 */
function mapTaskStatus(status: number | undefined | null): FollowupStatus {
  switch (status) {
    case 0:
      return "pending";
    case 1:
      return "in_progress";
    case 2:
      return "completed";
    case 3:
      return "overdue";
    default:
      return "pending";
  }
}

function normalizeTask(raw: RawFollowupTask): FollowupTask {
  return {
    id: String(raw.id),
    title: raw.title ?? "随访任务",
    category: TASK_TYPE_MAP[raw.taskType ?? ""] ?? "indicator",
    dueLabel: raw.dueDate ?? "待安排",
    description: raw.description ?? "",
    status: mapTaskStatus(raw.status),
    rawStatus: typeof raw.status === "number" ? raw.status : null,
    doctorName: raw.doctorName,
    patientName: raw.patientName,
  };
}

/**
 * 与旧 UserHealthModel.vue 的 statusCheck 完全一致的判定：
 *   valueRange 形如 "36,37.2"，值严格落在区间内算正常；区间缺失或越界一律按异常展示。
 * （旧实现：v-if="!statusCheck(row)" 显示「异常」，statusCheck 返回 undefined 时同样判异常。）
 */
export function isValueInRange(value: string | number, valueRange?: string | null): boolean {
  if (valueRange === null || valueRange === undefined || valueRange === "") return false;
  const parts = String(valueRange).split(",");
  if (parts.length < 2) return false;
  const v = Number(value);
  const min = Number(parts[0]);
  const max = Number(parts[1]);
  if (Number.isNaN(v) || Number.isNaN(min) || Number.isNaN(max)) return false;
  return v > min && v < max;
}

/** 把 UserHealthVO 列表按指标聚合为体征卡（取最近 6 次值做迷你曲线） */
function toVitalMetrics(records: RawUserHealthRecord[]): VitalMetric[] {
  if (!Array.isArray(records) || !records.length) return [];

  const byItem = new Map<string, RawUserHealthRecord[]>();
  for (const r of records) {
    const key =
      r.name ?? (r.healthModelConfigId != null ? `指标#${r.healthModelConfigId}` : "未知指标");
    const list = byItem.get(key) ?? [];
    list.push(r);
    byItem.set(key, list);
  }

  return Array.from(byItem.entries())
    .slice(0, 4)
    .map(([label, list]) => {
      const sorted = [...list].sort((a, b) =>
        String(a.createTime ?? "").localeCompare(String(b.createTime ?? ""))
      );
      const latest = sorted[sorted.length - 1];
      const previous = sorted.length > 1 ? sorted[sorted.length - 2] : undefined;
      const rawValue = latest.value;
      const inRange = isValueInRange(rawValue ?? "", latest.valueRange);

      const delta =
        previous && previous.value !== undefined && rawValue !== undefined
          ? `上次 ${previous.value}${latest.unit ?? ""}`
          : "暂无对比";

      return {
        id: String(latest.healthModelConfigId ?? latest.id ?? label),
        label,
        value: String(rawValue ?? "—"),
        unit: latest.unit ?? "",
        status: inRange ? "normal" : "attention",
        delta,
        updatedAt: latest.createTime
          ? `${String(latest.createTime).slice(11, 16)} 已测`
          : "待测",
        sparkline: sorted.map((r) => Number(r.value) || 0).slice(-6),
      } satisfies VitalMetric;
    });
}

/* ---------------------------- 适配器实现 ---------------------------- */

/**
 * 随访任务列表。
 * 独立为函数（而非对象方法）的原因：对象方法用简写语法时 this 不绑定。
 */
async function getFollowupTasks(): Promise<FollowupTask[]> {
  const info = await http.get<UserProfile>("/user/info");
  const raw = await http.get<RawFollowupTask[]>(`/followup/task/patient/${info.id}`);
  return (raw ?? []).map(normalizeTask);
}

/** 近 N 天的起止时间，格式与旧端一致：yyyy-MM-ddTHH:mm:ss */
function recentRange(days: number): { startTime: string; endTime: string } {
  const end = new Date();
  const start = new Date(end.getTime() - (days - 1) * 24 * 60 * 60 * 1000);
  const fmt = (d: Date, time: string) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
      d.getDate()
    ).padStart(2, "0")}T${time}`;
  return { startTime: fmt(start, "00:00:00"), endTime: fmt(end, "23:59:59") };
}

function query(path: string, values: Record<string, string | number>) {
  return `${path}?${new URLSearchParams(Object.entries(values).map(([key, value]) => [key, String(value)]))}`;
}

const agent = "/user/data-agent";
const session = (id: string) => `${agent}/sessions/${encodeURIComponent(id)}`;

export const healthApi = {
  getDepartments: () => http.get<Contract.Department[]>("/appointment/departments"),
  getDoctors: (departmentId: number) =>
    http.get<Contract.Doctor[]>(query("/appointment/doctors", { departmentId })),
  getMyAppointments: (page?: Contract.PageQuery) =>
    http.post<Contract.AppointmentItem[]>("/appointment/query", page ?? {}),
  getSchedules: (doctorId: number, date: string) =>
    http.get<Contract.DoctorSchedule[]>(query("/appointment/schedules", { doctorId, date })),
  bookAppointment: (scheduleId: number, symptomDescription: string) =>
    http.post<void>("/appointment/book", { scheduleId, symptomDescription }),
  cancelAppointment: (id: number) => http.post<void>(`/appointment/cancel/${id}`),
  getExams: () => http.get<Contract.QuizExam[]>("/quiz/exam/list"),
  getQuizRecords: () => http.get<Contract.QuizRecord[]>("/quiz/records"),
  getExam: (id: number) => http.get<Contract.QuizExam>(`/quiz/exam/${id}`),
  async getExamQuestions(id: number) {
    const rows = await http.get<Array<Contract.QuizQuestionVO & { answer?: unknown; analysis?: unknown }>>(
      `/quiz/exam/${id}/questions`,
    );
    return rows.map(({ id, title, questionType, options, score, answer, analysis }) => {
      if (answer != null || analysis != null) throw new Error("试卷题目响应包含答案或解析，无法开始测评");
      return { id, title, questionType, options, score };
    });
  },
  startExam: (id: number) => http.post<Contract.QuizRecord>(`/quiz/start/${id}`),
  submitExam: (id: number, answers: Contract.QuizAnswerInput[]) =>
    http.post<void>(`/quiz/submit/${id}`, answers),
  getMallCategories: () => http.get<Contract.MallCategory[]>("/mall/categories"),
  async getMallProducts(filters: Contract.MallQuery & Contract.PageQuery) {
    const rows = await http.post<Array<Omit<Contract.MallProduct, "price"> & { price: string | number }>>(
      "/mall/product/query", filters,
    );
    return rows.map((row) => ({ ...row, price: Number(row.price) }));
  },
  getCart: () => http.get<Contract.CartItem[]>("/mall/cart/list"),
  addToCart: (productId: number, quantity: number) =>
    http.post<void>(query("/mall/cart/add", { productId, quantity })),
  updateCart: (id: number, quantity: number) =>
    http.put<void>(query("/mall/cart/update", { id, quantity })),
  deleteCartItem: (id: number) => http.del<void>(`/mall/cart/${id}`),
  getMallAddresses: () => http.get<Contract.MallAddress[]>("/mall/address/list"),
  addMallAddress: (address: Omit<Contract.MallAddress, "id">) =>
    http.post<void>("/mall/address/save", address),
  createMallOrder: (addressId: number) => http.post<void>(query("/mall/order/create", { addressId })),
  payMallOrder: (id: number) => http.post<void>(`/mall/order/pay/${id}`),
  getMallOrders: () => http.get<Contract.MallOrder[]>("/mall/order/my"),
  getNews: (filters: Contract.NewsQuery) => http.post<Contract.NewsItem[]>("/news/query", filters),
  getMySavedNews: (page: Contract.PageQuery = {}) => http.post<Contract.NewsSaveItem[]>("/news-save/queryUser", page),
  toggleNewsSave: (newsId: number) => http.post<void>("/news-save/operation", { newsId }),
  getMessageTypes: () => http.get<Contract.MessageType[]>("/message/types"),
  getMessages: (filters: Contract.MessageQuery) => http.post<Contract.MessageItem[]>("/message/query", filters),
  clearMessages: () => http.put<void>("/message/clearMessage"),
  readNotification: (id: number) => http.post<void>(`/notification/read/${id}`),
  readAllNotifications: () => http.post<void>("/notification/readAll"),
  getUnreadCount: () => http.get<number>("/notification/unread"),
  getWsTicket: () => http.get<Contract.WsTicket>("/ws/ticket"),
  getDataAgentPresets: () => http.get<string[]>(`${agent}/presets`),
  getDataAgentSessions: () => http.get<Contract.DataAgentSession[]>(`${agent}/sessions`),
  getDataAgentMessages: (id: string) => http.get<Contract.DataAgentMessage[]>(`${session(id)}/messages`),
  renameDataAgentSession: (id: string, title: string) => http.put<void>(query(`${session(id)}/rename`, { title })),
  deleteDataAgentSession: (id: string) => http.del<void>(session(id)),
  clearDataAgentSessions: () => http.del<void>(`${agent}/sessions`),
  /**
   * 体征：POST /user-health/queryUser（分页）。
   * 空数组就是「没有记录」——返回 []，由页面展示空态；只有请求失败才抛错。
   */
  async getVitals(): Promise<VitalMetric[]> {
    const { startTime, endTime } = recentRange(7);
    const records = await http.post<RawUserHealthRecord[]>("/user-health/queryUser", {
      current: 1,
      size: 200,
      startTime,
      endTime,
    });
    return toVitalMetrics(records ?? []);
  },

  /**
   * 预设：后端未提供 /triage/presets（docs/04 §4 缺口 2），
   * 返回内置预设保证 AI 智诊页可用。接入 Vital-cortex 时替换此处。
   */
  getPresets(): Promise<ProcedurePreset[]> {
    return Promise.resolve(BUILTIN_PRESETS);
  },

  /** 使用现有本地规则，服务端尚未提供分诊端点。 */
  evaluateTriage(req: TriageEvaluateRequest): Promise<TriageEvaluateResult> {
    return Promise.resolve(evaluateLocalTriage(req));
  },

  getFollowupTasks,

  /**
   * 打卡：字段是 content（FollowupRecord），且旧端要求内容必填。
   * 旧实现会先弹「请输入打卡内容」，这里在适配器层再兜一道，避免空备注入库。
   */
  async submitCheckin(taskId: string, note: string): Promise<FollowupTask> {
    const content = note.trim();
    if (!content) throw new Error("请输入打卡内容");
    await http.post<unknown>("/followup/checkin", {
      taskId: Number(taskId),
      content,
    });
    const list = await getFollowupTasks().catch(() => [] as FollowupTask[]);
    return (
      list.find((t) => t.id === taskId) ?? {
        id: taskId,
        title: "随访任务",
        category: "indicator",
        dueLabel: "刚刚已完成",
        description: "",
        status: "completed",
        rawStatus: 2,
        completedNote: content,
      }
    );
  },

  /**
   * 报告列表：后端确实没有列表接口（不是请求失败），所以既不抛错也不回落 Mock，
   * 返回空数组由页面展示明确空态，避免伪造报告。
   */
  getReports(): Promise<LabReport[]> {
    return Promise.resolve([]);
  },

  async getMetricTrends(days: number): Promise<Contract.MetricTrend[]> {
    const size = 100;
    const latestByMetric = new Map<string, { name: string; unit: string; days: Map<string, RawUserHealthRecord> }>();
    const range = recentRange(days);
    for (let current = 1; current <= 20; current++) {
      const rows = await http.post<RawUserHealthRecord[]>("/user-health/queryUser", { ...range, current, size });
      for (const row of rows) {
        const { name, createTime } = row;
        const date = createTime?.slice(0, 10);
        if (!name || !date || row.value == null || !String(row.value).trim() || !Number.isFinite(Number(row.value))) continue;
        const key = JSON.stringify([name, row.unit ?? ""]);
        const metric = latestByMetric.get(key) ?? { name, unit: row.unit ?? "", days: new Map() };
        const last = metric.days.get(date);
        if (!last || String(last.createTime) < createTime!) metric.days.set(date, row);
        latestByMetric.set(key, metric);
      }
      if (rows.length < size) {
        return [...latestByMetric.values()].map(({ name, unit, days: daily }) => ({
          name, unit,
          points: [...daily].sort(([a], [b]) => a.localeCompare(b)).map(([date, row]) => ({
            date, value: Number(row.value), status: isValueInRange(row.value!, row.valueRange) ? "normal" : "abnormal",
          })),
        }));
      }
    }
    throw new Error("当前时间范围内记录过多，请缩短时间范围");
  },

  streamAiChat: streamChat,

  /** 当前登录用户：GET /user/info（UserVO） */
  getMe(): Promise<UserProfile> {
    return http.get<UserProfile>("/user/info");
  },

  /** 打卡记录：GET /followup/task/{taskId}/records */
  getTaskRecords(taskId: string): Promise<FollowupRecord[]> {
    return http
      .get<FollowupRecord[]>(`/followup/task/${taskId}/records`)
      .then((list) => list ?? []);
  },

  /** 上传 PDF 解析：POST /pdf/parse，multipart 字段名 file，仅支持 .pdf */
  async parsePdf(file: File): Promise<PdfParseResult> {
    const form = new FormData();
    form.append("file", file, file.name);
    const data = await http.post<PdfParseResult>("/pdf/parse", form);
    return data ?? {};
  },

  /** 健康档案 PDF 下载地址（旧 Report.vue 用 window.open 直接下载） */
  healthPdfUrl(): string {
    return `${API_BASE}/report/health-pdf`;
  },

  /**
   * 登录：POST /user/login { userAccount, userPwd }。
   * 后端返回 { token, role, refreshToken }。
   */
  async login(account: string, password: string): Promise<{ role?: number }> {
    const data = await http.post<{ token: string; role?: number; refreshToken?: string | null }>(
      "/user/login",
      { userAccount: account, userPwd: password }
    );
    authStore.token = data.token;
    authStore.refresh = data.refreshToken ?? null;
    return { role: data.role };
  },

  /* ---------------- 以下为契约外补充能力 ---------------- */

  /** 资料更新：PUT /user/update（UserUpdateDTO） */
  updateProfile(payload: {
    userAccount?: string;
    userName?: string;
    userEmail?: string;
    userAvatar?: string;
  }): Promise<unknown> {
    return http.put<unknown>("/user/update", payload);
  },

  /** 修改密码：PUT /user/updatePwd { oldPwd, newPwd }（改密后旧 token 全部失效） */
  updatePassword(oldPwd: string, newPwd: string): Promise<unknown> {
    return http.put<unknown>("/user/updatePwd", { oldPwd, newPwd });
  },

  /** 用户设置：GET /user/settings */
  getSettings(): Promise<Record<string, unknown>> {
    return http.get<Record<string, unknown>>("/user/settings").then((s) => s ?? {});
  },

  /** 用户设置：PUT /user/settings */
  updateSettings(settings: Record<string, unknown>): Promise<unknown> {
    return http.put<unknown>("/user/settings", settings);
  },

  /** 注册：POST /user/register（UserRegisterDTO） */
  register(payload: {
    userAccount: string;
    userPwd: string;
    userName: string;
    userEmail?: string;
  }): Promise<unknown> {
    return http.post<unknown>("/user/register", payload);
  },

  /* ---------------- AI 会话（旧 AiAnalysis.vue 使用的后端会话） ---------------- */

  /** 会话列表：GET /ai/conversations */
  getConversations(agentType?: string): Promise<AiConversation[]> {
    const query = agentType ? `?agentType=${encodeURIComponent(agentType)}` : "";
    return http.get<AiConversation[]>(`/ai/conversations${query}`).then((l) => l ?? []);
  },

  /** 会话消息：GET /ai/conversations/{id}/messages */
  getConversationMessages(conversationId: number): Promise<AiChatRecord[]> {
    return http
      .get<AiChatRecord[]>(`/ai/conversations/${conversationId}/messages`)
      .then((l) => l ?? []);
  },

  /** 删除会话：DELETE /ai/conversations/{id} */
  deleteConversation(conversationId: number): Promise<unknown> {
    return http.del<unknown>(`/ai/conversations/${conversationId}`);
  },

  /** 关键词抽取：POST /ai/keywords/extract { message }（旧端 knowledge 模式增强） */
  extractKeywords(message: string): Promise<string[]> {
    return http
      .post<string[]>("/ai/keywords/extract", { message })
      .then((l) => l ?? [])
      .catch(() => [] as string[]);
  },

  /** 登出：POST /user/logout（服务端递增会话版本），随后清本地 token */
  async logout(): Promise<void> {
    try {
      await http.post<unknown>("/user/logout");
    } finally {
      authStore.clear();
    }
  },

  /** 指标字典：POST（不是 GET） */
  getHealthModels(): Promise<RawHealthModel[]> {
    return http.post<RawHealthModel[]>("/health-model-config/modelList", {}).then((l) => l ?? []);
  },

  /** 语音合成：返回 mp3 blob */
  async synthesize(text: string): Promise<Blob> {
    const body = new URLSearchParams();
    body.append("text", text);
    return http.post<Blob>("/voice/tts", body, { raw: true });
  },

  /** 语音识别：返回文本 */
  async recognize(wav: Blob): Promise<string> {
    const form = new FormData();
    form.append("file", wav, "recording.wav");
    return http.post<string>("/voice/asr", form);
  },
} satisfies Omit<HealthApiAdapter, "getAnalytics"> & {
  [key: string]: unknown;
  streamAiChat: typeof streamChat;
  login: (account: string, password: string) => Promise<{ role?: number }>;
  updateProfile: (payload: {
    userAccount?: string;
    userName?: string;
    userEmail?: string;
    userAvatar?: string;
  }) => Promise<unknown>;
  updatePassword: (oldPwd: string, newPwd: string) => Promise<unknown>;
  getSettings: () => Promise<Record<string, unknown>>;
  updateSettings: (settings: Record<string, unknown>) => Promise<unknown>;
  register: (payload: {
    userAccount: string;
    userPwd: string;
    userName: string;
    userEmail?: string;
  }) => Promise<unknown>;
  getConversations: (agentType?: string) => Promise<AiConversation[]>;
  getConversationMessages: (conversationId: number) => Promise<AiChatRecord[]>;
  deleteConversation: (conversationId: number) => Promise<unknown>;
  extractKeywords: (message: string) => Promise<string[]>;
  logout: () => Promise<void>;
  getHealthModels: () => Promise<RawHealthModel[]>;
  synthesize: (text: string) => Promise<Blob>;
  recognize: (wav: Blob) => Promise<string>;
  healthPdfUrl: () => string;
};

export type { RawFollowupTask, RawUserHealthRecord, RawHealthModel };
export { normalizeTask, toVitalMetrics, mapTaskStatus };
