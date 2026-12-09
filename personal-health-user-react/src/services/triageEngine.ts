import type { TriageEvaluateRequest, TriageEvaluateResult } from "./apiContract";

export function evaluateLocalTriage(req: TriageEvaluateRequest): TriageEvaluateResult {
  const started = performance.now();
  const confirmedPositive: string[] = [];
  const confirmedNegative: string[] = [];
  const unassessedOrMissing: string[] = [];
  let red = false;
  for (const card of req.cards) {
    if (card.answer === "yes") {
      confirmedPositive.push(card.shortLabel);
      if (card.severityHint === "red_flag") red = true;
    } else if (card.answer === "no") {
      confirmedNegative.push(card.shortLabel);
    } else {
      const reason = card.answer === "unmeasured" ? "未测或线上无法查体" : "不清楚或未回答";
      unassessedOrMissing.push(`${card.shortLabel}（${reason}）`);
    }
  }
  const freeText = req.freeText.trim();
  if (freeText) unassessedOrMissing.push(`补充说明需人工核对：${freeText}`);
  // 文字匹配仅用于提醒核对，不能把否认、疑问或转述当成阳性事实。
  const redText = /黑便|柏油|呕血|胸痛|喘不上气|呼吸困难|昏厥/.test(freeText);
  const yellowText = /渗液|发红|隐痛|拉肚子|尿少|发烧/.test(freeText);
  const riskLevel = red || redText ? "red"
    : confirmedPositive.length || yellowText ? "yellow"
    : confirmedNegative.length >= 2 && !unassessedOrMissing.length ? "green" : "unknown";
  const patientReply = {
    red: "本地规则提示需关注急症信号。如果您现在有这些症状，请及时就医。",
    yellow: "本地规则提示有需要进一步了解的情况，建议联系您的医护团队。",
    green: "您已回答的选项未触发预设提醒。请继续按医护团队的计划随访。",
    unknown: "部分情况尚未确认，本地规则无法给出判断。",
  }[riskLevel];
  const clinicalImpression = redText && !red
    ? "补充文字触发提醒，症状与上下文需人工核对。"
    : "以上内容由本地规则整理，未作临床诊断。";
  return {
    riskLevel, patientReply,
    todoPriority: riskLevel === "red" ? "urgent" : riskLevel === "green" ? "none" : "soon",
    handoff: { confirmedPositive, confirmedNegative, unassessedOrMissing, clinicalImpression },
    latencyMs: Math.round(performance.now() - started),
  };
}
