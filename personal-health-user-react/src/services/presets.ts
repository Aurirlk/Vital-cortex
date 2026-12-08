import type { ProcedurePreset } from "./apiContract";

/** 内置术式/场景预设：后端分诊引擎不可用时的兜底数据源 */
export const BUILTIN_PRESETS: ProcedurePreset[] = [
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
