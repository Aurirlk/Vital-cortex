/**
 * Unified frontend-to-backend API contract.
 * Currently backed by `mockService.ts`; later swap in an HTTP implementation
 * targeting:
 *  - PersonalHealth Java API (`/ai/chat/stream`, `/followup/*`, `/voice/asr`, `/voice/tts`)
 *  - Vital-cortex Triage HTTP API (`/triage/presets`, `/triage/evaluate`)
 */

export type NavTab = "overview" | "consult" | "chat" | "analytics" | "followup" | "reports";

export interface Department { id: number; name: string; }
export interface Doctor { id: number; name: string; title?: string; }
export interface DoctorSchedule {
  id: number; doctorId: number; scheduleDate: string; timeSlot: string;
  maxPatients: number; bookedCount: number; status: number;
}
export interface AppointmentItem {
  id: number; status: number; doctorName: string; doctorTitle?: string; departmentName?: string;
  appointmentDate?: string; scheduleDate?: string; timeSlot: string; timeSlotName?: string;
  serialNumber?: number; symptomDescription?: string; cancelReason?: string;
}
export interface QuizExam {
  id: number; title: string; description?: string; durationMinutes: number; totalScore: number;
}
export interface QuizQuestionVO {
  id: number; questionType: number; title: string; options?: string | null; score?: number;
}
export interface QuizRecord {
  id: number; examId: number; status: number; score?: number; totalScore?: number;
  correctCount?: number; questionCount?: number;
}
export interface QuizAnswerInput { questionId: number; answer: string; }
export interface MallCategory { id: number; name: string; }
export interface MallProduct {
  id: number; name: string; price: number; cover?: string; description?: string; stock?: number;
}
export interface MallQuery {
  categoryId?: number; productType?: string; keyword?: string; minPrice?: number; maxPrice?: number;
}
export interface CartItem {
  id: number; productId: number; productName: string; productPrice: number | string;
  productCover?: string; quantity: number; stock?: number;
}
export interface MallOrder {
  id: number; orderNo?: string; totalAmount?: number | string; status: number;
  items?: Array<{ id: number; productName?: string; quantity: number }>;
}
export interface MallAddress {
  id: number; receiverName: string; receiverPhone: string;
  province: string; city: string; district: string; detailAddress: string;
}
export interface PageQuery { current?: number; size?: number; startTime?: string; endTime?: string; }
export interface NewsItem {
  id: number; title?: string; name?: string; content?: string; summary?: string; cover?: string;
  tagName?: string; createTime?: string; publishedAt?: string;
}
export interface NewsSaveItem extends NewsItem { newsId: number; newsCreateTime?: string; }
export interface NewsQuery extends PageQuery { name?: string; tagId?: number; }
export interface MessageType { type: number; detail: string; }
export interface MessageQuery extends PageQuery { messageType?: number; content?: string; isRead?: boolean; }
export interface MessageItem {
  id: number; title?: string; content?: string; evaluationsContent?: string;
  isRead?: boolean; linkUrl?: string; createTime?: string;
}
export interface WsEvent { type?: string; [field: string]: unknown; }
export interface WsTicket { ticket: string; expiresIn: number; }
export interface DataAgentStep {
  order: number; step: string; title: string; status: "RUNNING" | "SUCCESS" | "FAILED"; summary?: string;
}
export interface DataAgentResult {
  success: boolean; answer?: string; message?: string; sessionId?: string; report?: unknown;
  rows?: Record<string, unknown>[]; sql?: string; rowCount?: number;
}
export interface DataAgentSession { id: number | string; title?: string; }
export interface DataAgentMessage { id: number | string; role: string; content: string; }
export interface TrendPoint { date: string; value: number; status: "normal" | "abnormal"; }
export interface MetricTrend { name: string; unit: string; points: TrendPoint[]; }

export type RiskLevel = "green" | "yellow" | "red" | "unknown";

export type CardAnswer = "yes" | "no" | "unmeasured" | "unclear";

export interface VitalMetric {
  id: string;
  label: string;
  value: string;
  unit: string;
  status: "normal" | "attention" | "good";
  delta: string;
  updatedAt: string;
  sparkline: number[];
}

export interface SymptomCardItem {
  id: string;
  shortLabel: string;
  question: string;
  voicePrompt: string;
  severityHint: "red_flag" | "standard";
  answer?: CardAnswer;
}

export interface ProcedurePreset {
  id: string;
  department: string;
  title: string;
  stageLabel: string;
  postopDay: number | null;
  expectedSummary: string;
  cards: SymptomCardItem[];
}

export interface TriageEvaluateRequest {
  presetId: string;
  cards: Array<{
    id: string;
    shortLabel: string;
    question: string;
    severityHint: "red_flag" | "standard";
    answer: CardAnswer;
  }>;
  freeText: string;
}

export interface TriageEvaluateResult {
  riskLevel: RiskLevel;
  todoPriority: "urgent" | "soon" | "none";
  patientReply: string;
  handoff: {
    confirmedPositive: string[];
    confirmedNegative: string[];
    unassessedOrMissing: string[];
    clinicalImpression: string;
  };
  latencyMs: number;
}

export type FollowupCategory =
  | "indicator"
  | "medication"
  | "appointment"
  | "exercise"
  | "diet";

/**
 * 随访任务状态：与后端 FollowupTask.status 整数一一对应，**不得压缩**。
 *   0 待开始 → pending
 *   1 进行中 → in_progress
 *   2 已完成 → completed
 *   3 已逾期 → overdue
 * 旧 Vue 端 Followup.vue 用 ["待开始","进行中","已完成","已逾期"] 四态展示，
 * 且只有 status < 2 才允许打卡。
 */
export type FollowupStatus = "pending" | "in_progress" | "completed" | "overdue";

export interface FollowupTask {
  id: string;
  title: string;
  category: FollowupCategory;
  dueLabel: string;
  description: string;
  status: FollowupStatus;
  /** 后端原始整数状态，UI 需要时可直接使用 */
  rawStatus: number | null;
  doctorName?: string;
  patientName?: string;
  completedNote?: string;
}

export interface FollowupRecord {
  id: number;
  taskId: number;
  content: string;
  proof?: string | null;
  status?: number | null;
  createTime?: string;
}

/** GET /user/info 返回的 UserVO（真实登录用户，禁止用示例人物替代） */
export interface UserProfile {
  id: number;
  userAccount: string;
  userName: string;
  userAvatar?: string | null;
  userEmail?: string | null;
  userRole?: number | null;
  createTime?: string | null;
}

/** POST /pdf/parse 返回 Map<String,String>，键由 PdfParseServiceImpl 决定 */
export interface PdfParseResult {
  systolic?: string;
  diastolic?: string;
  bloodGlucose?: string;
  weight?: string;
  height?: string;
  heartRate?: string;
  bmi?: string;
  rawText?: string;
}

export interface LabAbnormalItem {
  name: string;
  value: string;
  unit: string;
  direction: "up" | "down";
  referenceRange: string;
  positionPercent: number; // 0-100 visual bar indicator
  note: string;
}

export interface LabReport {
  id: string;
  title: string;
  reportType: string;
  reportDate: string;
  hospital: string;
  rawChars: number;
  distilledChars: number;
  summary: string;
  abnormalItems: LabAbnormalItem[];
  normalItems: Array<{ name: string; value: string; unit: string }>;
}

export type AnalyticsRange = "7d" | "14d" | "30d";

export interface AnalyticsRangeSnapshot {
  range: AnalyticsRange;
  label: string;
  dates: string[];
  /** Line chart series: body temperature (℃) & fasting/fingerstick glucose (mmol/L) */
  temperature: number[];
  glucose: number[];
  /** Pie chart series: check-in & symptom triage breakdown */
  distribution: Array<{
    name: string;
    value: number;
    color: string;
  }>;
  /** Bar chart series: daily recovery walking minutes vs recommended target */
  walkingActual: number[];
  walkingTarget: number[];
  summary: {
    avgTemp: string;
    glucoseDrop: string;
    adherenceRate: string;
    totalWalkMins: number;
    aiInsight: string;
  };
}

export interface HealthApiAdapter {
  getVitals(): Promise<VitalMetric[]>;
  getPresets(): Promise<ProcedurePreset[]>;
  evaluateTriage(req: TriageEvaluateRequest): Promise<TriageEvaluateResult>;
  getFollowupTasks(): Promise<FollowupTask[]>;
  submitCheckin(taskId: string, note: string): Promise<FollowupTask>;
  getReports(): Promise<LabReport[]>;
  getAnalytics(): Promise<Record<AnalyticsRange, AnalyticsRangeSnapshot>>;
  /** 当前登录用户（GET /user/info） */
  getMe(): Promise<UserProfile>;
  /** 打卡记录（GET /followup/task/{taskId}/records） */
  getTaskRecords(taskId: string): Promise<FollowupRecord[]>;
  /** 上传 PDF 解析（POST /pdf/parse） */
  parsePdf(file: File): Promise<PdfParseResult>;
}
