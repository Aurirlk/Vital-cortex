import type {
  AnalyticsRange,
  AnalyticsRangeSnapshot,
  FollowupTask,
  HealthApiAdapter,
  LabReport,
  ProcedurePreset,
  TriageEvaluateRequest,
  TriageEvaluateResult,
  VitalMetric,
} from "./apiContract";

const INITIAL_VITALS: VitalMetric[] = [
  {
    id: "temp",
    label: "今日体温",
    value: "36.7",
    unit: "℃",
    status: "good",
    delta: "较昨日持平",
    updatedAt: "08:30 已测",
    sparkline: [36.9, 36.8, 36.7, 36.8, 36.6, 36.7],
  },
  {
    id: "hr",
    label: "静息心率",
    value: "74",
    unit: "次/分",
    status: "good",
    delta: "窦性平稳",
    updatedAt: "08:35 已测",
    sparkline: [78, 76, 75, 77, 73, 74],
  },
  {
    id: "glucose",
    label: "今日指尖血糖",
    value: "6.4",
    unit: "mmol/L",
    status: "attention",
    delta: "较前次化验明显回落",
    updatedAt: "07:45 居家自测",
    sparkline: [11.2, 9.1, 8.0, 7.2, 6.7, 6.4],
  },
  {
    id: "steps",
    label: "术后步行",
    value: "18",
    unit: "分钟",
    status: "good",
    delta: "恢复稳步提升",
    updatedAt: "今日累计",
    sparkline: [6, 8, 10, 12, 15, 18],
  },
];

const PRESETS: ProcedurePreset[] = [
  {
    id: "esd_d2",
    department: "消化内科",
    title: "胃早癌 ESD 术后",
    stageLabel: "术后第 2 天",
    postopDay: 2,
    expectedSummary: "轻度上腹隐痛应逐渐减轻，无呕血黑便及持续高热。",
    cards: [
      {
        id: "melena",
        shortLabel: "黑便 / 呕血",
        question: "大便有没有发黑像柏油一样，或者吐血/咖啡色液体？",
        voicePrompt: "第一项，请问大便有没有发黑像柏油一样，或者出现呕血？",
        severityHint: "red_flag",
      },
      {
        id: "pain_trend",
        shortLabel: "腹痛变化",
        question: "肚子痛相比昨天是不是一直没减轻，甚至更重了？",
        voicePrompt: "第二项，请问肚子隐隐作痛相比昨天，是一直没减还是加重了？",
        severityHint: "standard",
      },
      {
        id: "fever",
        shortLabel: "发热情况",
        question: "今天测过体温吗？有没有超过 38 度发烧？",
        voicePrompt: "第三项，请问今天量过体温吗，有没有发烧超过三十八度？",
        severityHint: "standard",
      },
      {
        id: "dizziness",
        shortLabel: "头晕心慌",
        question: "有没有觉得头晕、心慌、出冷汗或明显乏力？",
        voicePrompt: "第四项，请问有没有出现头晕、心慌或者出冷汗？",
        severityHint: "red_flag",
      },
    ],
  },
  {
    id: "colon_d10",
    department: "胃肠外科",
    title: "结肠癌腹腔镜术后",
    stageLabel: "术后第 10 天",
    postopDay: 10,
    expectedSummary: "切口应干燥对合、排气排便通畅，无发热及明显腹胀。",
    cards: [
      {
        id: "wound",
        shortLabel: "切口外观",
        question: "手术切口有没有发红、肿痛、流液体或渗血？",
        voicePrompt: "第一项，请问手术切口有没有发红、肿痛或者渗液？",
        severityHint: "standard",
      },
      {
        id: "bowel",
        shortLabel: "排气排便与尿量",
        question: "有没有停止排气排便、明显腹泻，或尿量变少？",
        voicePrompt: "第二项，请问排气排便通畅吗，有没有拉肚子或者尿变少？",
        severityHint: "standard",
      },
      {
        id: "dyspnea",
        shortLabel: "呼吸费力 / 胸闷",
        question: "坐着休息或轻微走动时，有没有突然气促或胸口发闷？",
        voicePrompt: "第三项，请问安静坐着或走几步路时，有没有觉得喘不上气或胸闷？",
        severityHint: "red_flag",
      },
      {
        id: "temp_check",
        shortLabel: "发热寒战",
        question: "最近体温有没有超过 38 度，或伴有发冷打寒战？",
        voicePrompt: "第四项，请问最近有没有发烧超过三十八度或打寒战？",
        severityHint: "red_flag",
      },
    ],
  },
  {
    id: "routine",
    department: "全科健康管理",
    title: "常规健康 / 慢病复查咨询",
    stageLabel: "日常随访",
    postopDay: null,
    expectedSummary: "结合近期体征、化验单与用药情况提供安全随访梳理。",
    cards: [
      {
        id: "chest_pain",
        shortLabel: "胸痛 / 呼吸困难",
        question: "有没有突发胸痛、呼吸加重或明显心慌？",
        voicePrompt: "第一项，请问有没有突然胸口疼痛或者呼吸困难？",
        severityHint: "red_flag",
      },
      {
        id: "bp_sugar",
        shortLabel: "血压 / 血糖波动",
        question: "近期在家测的血压或血糖有没有明显偏高或偏低？",
        voicePrompt: "第二项，请问最近在家测血压或血糖，有没有明显偏高或偏低？",
        severityHint: "standard",
      },
      {
        id: "med_issue",
        shortLabel: "用药核对",
        question: "目前吃的药有没有漏服、不良反应或药盒核对疑问？",
        voicePrompt: "第三项，请问近期服药有没有漏服或者不清楚用法的情况？",
        severityHint: "standard",
      },
      {
        id: "sleep_diet",
        shortLabel: "睡眠与饮食",
        question: "最近食欲、睡眠和日常精力和平时比有没有明显下降？",
        voicePrompt: "第四项，请问最近吃饭、睡觉和精神状态有没有明显变差？",
        severityHint: "standard",
      },
    ],
  },
];

let followupStore: FollowupTask[] = [
  {
    id: "ft-1",
    title: "晨起与晚间体温记录",
    category: "indicator",
    dueLabel: "今日 20:00 前",
    description: "每日两次测量腋温，如 ≥ 38.0℃ 请直接在 AI 智诊页反馈。",
    status: "pending",
    rawStatus: 0,
  },
  {
    id: "ft-2",
    title: "切口外观观察与记录",
    category: "indicator",
    dueLabel: "今日 21:00 前",
    description: "观察敷料与切口边缘是否干爽、有无红肿渗液，切勿自行按压。",
    status: "in_progress",
    rawStatus: 1,
  },
  {
    id: "ft-3",
    title: "出院带药按时核对",
    category: "medication",
    dueLabel: "今日已完成",
    description: "按出院书面处方核对早餐前与晚餐后用药，不自行加减剂量。",
    status: "completed",
    rawStatus: 2,
    completedNote: "已按处方服药，无胃部不适。",
  },
  {
    id: "ft-4",
    title: "术后第 14 天消化科复诊",
    category: "appointment",
    dueLabel: "3 天后 · 周四上午",
    description: "携带出院小结、血常规与最新生化报告至门诊 3 楼复查病理结果。",
    status: "pending",
    rawStatus: 0,
  },
  {
    id: "ft-5",
    title: "术后步行训练 20 分钟",
    category: "exercise",
    dueLabel: "昨日未完成",
    description: "按康复计划在室内缓步行走，出现头晕心慌立即停止。",
    status: "overdue",
    rawStatus: 3,
  },
  {
    id: "ft-6",
    title: "术后流质饮食记录",
    category: "diet",
    dueLabel: "今日 19:00 前",
    description: "记录三餐种类与进食后有无腹胀腹痛。",
    status: "pending",
    rawStatus: 0,
  },
];

const MOCK_REPORTS: LabReport[] = [
  {
    id: "rep-biochem-365",
    title: "肝肾功及空腹生化 34 项",
    reportType: "生化检验",
    reportDate: "2026-12-05",
    hospital: "院内检验科 · 已自动提纯",
    rawChars: 54217,
    distilledChars: 409,
    summary: "已自动过滤 27 项正常指标，重点提炼 4 项术后需关注异常（血糖与渗透压偏高、白蛋白轻度偏低）。",
    abnormalItems: [
      {
        name: "空腹葡萄糖 (GLU)",
        value: "11.21",
        unit: "mmol/L",
        direction: "up",
        referenceRange: "3.90 - 6.10",
        positionPercent: 92,
        note: "明显高于参考上限，建议结合术后应激及既往血糖史由医生评估。",
      },
      {
        name: "血浆渗透压",
        value: "311.57",
        unit: "mOsm/kg",
        direction: "up",
        referenceRange: "280 - 310",
        positionPercent: 80,
        note: "轻度偏高，提示需留意口渴乏力与尿量变化。",
      },
      {
        name: "白蛋白 (ALB)",
        value: "38.80",
        unit: "g/L",
        direction: "down",
        referenceRange: "40.0 - 55.0",
        positionPercent: 18,
        note: "轻度偏低，术后营养恢复期常见，复诊时请医生评估营养支持。",
      },
      {
        name: "总蛋白 (TP)",
        value: "64.60",
        unit: "g/L",
        direction: "down",
        referenceRange: "65.0 - 85.0",
        positionPercent: 22,
        note: "临界略低，随复查动态观察。",
      },
    ],
    normalItems: [
      { name: "谷丙转氨酶 (ALT)", value: "22", unit: "U/L" },
      { name: "谷草转氨酶 (AST)", value: "24", unit: "U/L" },
      { name: "肌酐 (Cr)", value: "68", unit: "μmol/L" },
      { name: "血钾 (K+)", value: "4.12", unit: "mmol/L" },
      { name: "血钠 (Na+)", value: "140.5", unit: "mmol/L" },
      { name: "总胆红素 (TBIL)", value: "12.4", unit: "μmol/L" },
    ],
  },
  {
    id: "rep-ct-363",
    title: "全腹及盆腔 CT 平扫复查",
    reportType: "影像检查",
    reportDate: "2026-11-29",
    hospital: "院内放射科 · 摘要模式",
    rawChars: 3536,
    distilledChars: 556,
    summary: "术区周围少许渗出较前稍吸收；左侧髂肌深部新增片状低密度影，影像建议结合临床必要时行 MR 进一步明确。",
    abnormalItems: [
      {
        name: "左侧髂肌深部低密度影",
        value: "新增",
        unit: "待查",
        direction: "up",
        referenceRange: "无新增积液",
        positionPercent: 84,
        note: "报告提示积液或感染待除，请尽快带片联系主治医生团队核查。",
      },
    ],
    normalItems: [
      { name: "术区周围渗出", value: "较前稍吸收", unit: "" },
      { name: "吻合口对位", value: "未见明显游离气体", unit: "" },
    ],
  },
];

const MOCK_ANALYTICS: Record<AnalyticsRange, AnalyticsRangeSnapshot> = {
  "7d": {
    range: "7d",
    label: "近 7 天",
    dates: ["12-01", "12-02", "12-03", "12-04", "12-05", "12-06", "12-07"],
    temperature: [37.4, 37.2, 37.0, 36.9, 36.8, 36.7, 36.7],
    glucose: [10.4, 9.6, 8.9, 8.1, 7.4, 6.8, 6.4],
    distribution: [
      { name: "按时达标打卡", value: 14, color: "#0EA5E9" },
      { name: "症状正常确认", value: 9, color: "#10B981" },
      { name: "轻度关注复核", value: 3, color: "#F59E0B" },
      { name: "未测待补缺口", value: 2, color: "#94A3B8" },
    ],
    walkingActual: [6, 8, 10, 12, 15, 16, 18],
    walkingTarget: [10, 10, 12, 12, 15, 15, 18],
    summary: {
      avgTemp: "36.96 ℃",
      glucoseDrop: "-4.0 mmol/L",
      adherenceRate: "92.8%",
      totalWalkMins: 85,
      aiInsight:
        "近 7 天体温由术后轻度应激 37.4℃ 稳步回落至 36.7℃；居家指尖血糖呈持续下降趋势，每日步行量已连续 3 天达到阶段建议目标。",
    },
  },
  "14d": {
    range: "14d",
    label: "近 14 天",
    dates: [
      "11-24", "11-25", "11-26", "11-27", "11-28", "11-29", "11-30",
      "12-01", "12-02", "12-03", "12-04", "12-05", "12-06", "12-07",
    ],
    temperature: [36.8, 36.9, 37.1, 37.6, 37.8, 37.5, 37.4, 37.4, 37.2, 37.0, 36.9, 36.8, 36.7, 36.7],
    glucose: [8.4, 8.8, 9.5, 10.9, 11.4, 11.2, 10.7, 10.4, 9.6, 8.9, 8.1, 7.4, 6.8, 6.4],
    distribution: [
      { name: "按时达标打卡", value: 28, color: "#0EA5E9" },
      { name: "症状正常确认", value: 19, color: "#10B981" },
      { name: "轻度关注复核", value: 6, color: "#F59E0B" },
      { name: "未测待补缺口", value: 3, color: "#94A3B8" },
    ],
    walkingActual: [4, 4, 5, 3, 4, 5, 6, 6, 8, 10, 12, 15, 16, 18],
    walkingTarget: [5, 5, 6, 6, 6, 8, 8, 10, 10, 12, 12, 15, 15, 18],
    summary: {
      avgTemp: "37.11 ℃",
      glucoseDrop: "-5.0 mmol/L",
      adherenceRate: "89.3%",
      totalWalkMins: 116,
      aiInsight:
        "14 天维度清晰呈现围手术期应激峰值（11-28 体温 37.8℃ / 血糖 11.4）到居家平稳恢复的完整拐点，当前各项指标均已回到安全通道。",
    },
  },
  "30d": {
    range: "30d",
    label: "近 30 天",
    dates: ["第 1 周", "第 2 周", "第 3 周（术期）", "第 4 周（居家）", "近 3 日"],
    temperature: [36.6, 36.7, 37.5, 37.1, 36.7],
    glucose: [7.8, 8.2, 11.0, 8.6, 6.6],
    distribution: [
      { name: "按时达标打卡", value: 56, color: "#0EA5E9" },
      { name: "症状正常确认", value: 38, color: "#10B981" },
      { name: "轻度关注复核", value: 9, color: "#F59E0B" },
      { name: "未测待补缺口", value: 5, color: "#94A3B8" },
    ],
    walkingActual: [140, 125, 38, 72, 49],
    walkingTarget: [140, 130, 45, 70, 48],
    summary: {
      avgTemp: "36.92 ℃",
      glucoseDrop: "趋近术前基线",
      adherenceRate: "91.6%",
      totalWalkMins: 424,
      aiInsight:
        "按周聚合可见第 3 周术期指标波动明显、活动量短暂回落；第 4 周起体温与血糖迅速回调，活动耐力正稳步向术前基线恢复。",
    },
  },
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const mockHealthApi: HealthApiAdapter = {
  async getVitals() {
    await sleep(120);
    return INITIAL_VITALS;
  },

  async getPresets() {
    await sleep(100);
    return PRESETS;
  },

  async evaluateTriage(req: TriageEvaluateRequest): Promise<TriageEvaluateResult> {
    const t0 = performance.now();
    await sleep(750);

    const preset = PRESETS.find((p) => p.id === req.presetId) ?? PRESETS[0];
    const positives: string[] = [];
    const negatives: string[] = [];
    const unassessed: string[] = [];

    let hasRedFlag = false;
    let hasYellowFlag = false;

    for (const c of req.cards) {
      if (c.answer === "yes") {
        positives.push(`${c.shortLabel}：患者明确勾选「有」`);
        if (c.severityHint === "red_flag") hasRedFlag = true;
        else hasYellowFlag = true;
      } else if (c.answer === "no") {
        negatives.push(`${c.shortLabel}：患者明确勾选「无」`);
      } else if (c.answer === "unmeasured") {
        unassessed.push(`${c.shortLabel}（未测 / 线上无法查）`);
      } else {
        unassessed.push(`${c.shortLabel}（患者表示没注意 / 不清楚）`);
      }
    }

    const free = req.freeText.trim();
    if (/黑便|柏油|呕血|胸痛|喘不上气|呼吸困难|单侧无力|视物模糊|昏厥/.test(free)) {
      hasRedFlag = true;
      positives.push(`自由补充触发高危关键词：「${free}」`);
    } else if (/渗液|发红|隐痛|拉肚子|尿少|发烧|吐/.test(free)) {
      hasYellowFlag = true;
      positives.push(`自由补充阳性主诉：「${free}」`);
    }

    // 线上无法查体永远保留在缺口槽位中（防脑补阴性）
    if (preset.id !== "routine") {
      unassessed.push("腹部触诊（压痛 / 反跳痛 / 肌紧张，线上无法查体）");
    }

    let riskLevel: TriageEvaluateResult["riskLevel"];
    let todoPriority: TriageEvaluateResult["todoPriority"];
    let patientReply: string;
    let clinicalImpression: string;

    if (hasRedFlag) {
      riskLevel = "red";
      todoPriority = "urgent";
      patientReply =
        "您反馈的情况属于需要立刻重视的高风险信号，请立即拨打急救电话或由家人陪同前往急诊就医。途中请保持安静休息，不要自行测量或记录琐碎指标。";
      clinicalImpression = `${preset.title}（${preset.stageLabel}），触发高危红旗信号，已标记紧急告警（urgent）。未测及线上不可查项目已独立列示，建议立即线下急诊评估。`;
    } else if (hasYellowFlag) {
      riskLevel = "yellow";
      todoPriority = "soon";
      patientReply =
        "已为您整理当前情况并同步医生团队，建议您尽快联系团队进一步评估。居家期间请留意症状是否持续加重、体温及大便颜色变化，切勿自行调整饮食禁忌或停药。";
      clinicalImpression = `${preset.title}（${preset.stageLabel}），存在偏离阶段预期（${preset.expectedSummary}）的阳性主诉。明确否认项与未测缺口已隔离，建议医生团队尽快跟进。`;
    } else if (positives.length === 0 && negatives.length >= 2) {
      riskLevel = "green";
      todoPriority = "none";
      patientReply =
        "您目前的恢复情况符合当前阶段预期，请继续按照出院计划关注复查时间。居家期间留意切口、体温及排便变化，如有不适随时联系医生团队即可。";
      clinicalImpression = `${preset.title}（${preset.stageLabel}），多项核心红旗已由患者明确否认，无阳性异常主诉，符合预期恢复轨迹。`;
    } else {
      riskLevel = "unknown";
      todoPriority = "soon";
      patientReply =
        "目前已记录您的反馈，由于部分核心体征尚未测量或暂未确认，建议补测体温或点击上方排查卡片完善信息，如有不适请随时联系医生团队。";
      clinicalImpression = `${preset.title}（${preset.stageLabel}），当前关键症状信息存在较大缺口（未测/不清楚），无法排除潜在风险，已保留待补全状态。`;
    }

    return {
      riskLevel,
      todoPriority,
      patientReply,
      handoff: {
        confirmedPositive: positives,
        confirmedNegative: negatives,
        unassessedOrMissing: unassessed,
        clinicalImpression,
      },
      latencyMs: Math.round(performance.now() - t0),
    };
  },

  async getFollowupTasks() {
    await sleep(100);
    return [...followupStore];
  },

  async submitCheckin(taskId: string, note: string) {
    await sleep(300);
    const content = note.trim();
    if (!content) throw new Error("请输入打卡内容");
    followupStore = followupStore.map((t) =>
      t.id === taskId
        ? { ...t, status: "completed", rawStatus: 2, dueLabel: "刚刚已完成", completedNote: content }
        : t
    );
    const updated = followupStore.find((t) => t.id === taskId);
    if (!updated) throw new Error("Task not found");
    return updated;
  },

  async getReports() {
    await sleep(120);
    return MOCK_REPORTS;
  },

  async getAnalytics() {
    await sleep(100);
    return MOCK_ANALYTICS;
  },

  async getMe() {
    await sleep(60);
    return {
      id: 1001,
      userAccount: "demo_patient",
      userName: "演示用户",
      userAvatar: null,
      userEmail: null,
      userRole: 2,
      createTime: "2026-01-01 00:00:00",
    };
  },

  async getTaskRecords(taskId: string) {
    await sleep(80);
    const task = followupStore.find((t) => t.id === taskId);
    if (!task?.completedNote) return [];
    return [
      {
        id: 1,
        taskId: Number(taskId.replace(/\D/g, "")) || 0,
        content: task.completedNote,
        proof: null,
        status: 1,
        createTime: "2026-12-07 09:00:00",
      },
    ];
  },

  async parsePdf() {
    await sleep(200);
    return {
      systolic: "128",
      diastolic: "82",
      bloodGlucose: "6.1",
      weight: "62",
      height: "168",
      heartRate: "74",
      bmi: "21.9",
      rawText: "（演示）PDF 解析结果",
    };
  },
};
