import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Loader2,
  Mic,
  Send,
  ShieldAlert,
  Sparkles,
  Volume2,
  VolumeX,
} from "lucide-react";
import type {
  CardAnswer,
  ProcedurePreset,
  TriageEvaluateResult,
} from "../services/apiContract";
import { mockHealthApi } from "../services/mockService";

interface AiConsultPageProps {
  presets: ProcedurePreset[];
}

const ANSWER_OPTIONS: Array<{
  value: CardAnswer;
  label: string;
  activeClass: string;
}> = [
  {
    value: "yes",
    label: "有",
    activeClass: "bg-rose-500 text-white border-rose-500 shadow-sm shadow-rose-500/25",
  },
  {
    value: "no",
    label: "无",
    activeClass: "bg-emerald-500 text-white border-emerald-500 shadow-sm shadow-emerald-500/25",
  },
  {
    value: "unmeasured",
    label: "未测",
    activeClass: "bg-sky-600 text-white border-sky-600 shadow-sm shadow-sky-500/25",
  },
  {
    value: "unclear",
    label: "没注意",
    activeClass: "bg-amber-500 text-white border-amber-500 shadow-sm shadow-amber-500/25",
  },
];

const RISK_META = {
  red: {
    label: "紧急红牌 · 立即就医",
    badge: "bg-rose-50 text-rose-700 border-rose-200",
    panel: "border-rose-200 bg-rose-50/50",
    icon: ShieldAlert,
  },
  yellow: {
    label: "关注黄牌 · 尽快联系医生",
    badge: "bg-amber-50 text-amber-700 border-amber-200",
    panel: "border-amber-200 bg-amber-50/50",
    icon: AlertTriangle,
  },
  green: {
    label: "恢复平稳 · 常规随访",
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
    panel: "border-emerald-200 bg-emerald-50/50",
    icon: CheckCircle2,
  },
  unknown: {
    label: "待补全 · 核心项未确认",
    badge: "bg-sky-50 text-sky-700 border-sky-200",
    panel: "border-sky-200 bg-sky-50/50",
    icon: ClipboardList,
  },
};

export const AiConsultPage: React.FC<AiConsultPageProps> = ({ presets }) => {
  const [selectedPresetId, setSelectedPresetId] = useState<string>(
    presets[0]?.id ?? "esd_d2"
  );
  const [answers, setAnswers] = useState<Record<string, CardAnswer>>({});
  const [freeText, setFreeText] = useState("");
  const [isVoiceReading, setIsVoiceReading] = useState(false);
  const [readingIndex, setReadingIndex] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<TriageEvaluateResult | null>(null);
  const [showDoctorSlot, setShowDoctorSlot] = useState(true);
  const timerRef = useRef<number | null>(null);

  const activePreset =
    presets.find((p) => p.id === selectedPresetId) ?? presets[0];

  const stopVoiceGuide = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsVoiceReading(false);
    setReadingIndex(null);
  };

  useEffect(() => {
    return () => stopVoiceGuide();
  }, []);

  const handleSelectPreset = (presetId: string) => {
    stopVoiceGuide();
    setSelectedPresetId(presetId);
    setAnswers({});
    setResult(null);
  };

  // Sequential voice-guided reading with vivid cyan/red card highlight
  const startVoiceGuide = () => {
    if (!activePreset) return;
    if (isVoiceReading) {
      stopVoiceGuide();
      return;
    }
    setIsVoiceReading(true);

    const readStep = (idx: number) => {
      if (idx >= activePreset.cards.length) {
        stopVoiceGuide();
        return;
      }
      setReadingIndex(idx);
      const card = activePreset.cards[idx];

      // Optional native browser speech synthesis (later replaced by POST /voice/tts audio queue)
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        try {
          window.speechSynthesis.cancel();
          const utter = new SpeechSynthesisUtterance(card.voicePrompt);
          utter.lang = "zh-CN";
          utter.rate = 1.02;
          window.speechSynthesis.speak(utter);
        } catch {
          // Visual highlight runs reliably even without browser TTS
        }
      }

      timerRef.current = window.setTimeout(() => {
        readStep(idx + 1);
      }, 2800);
    };

    readStep(0);
  };

  const handleSelectAnswer = (cardId: string, val: CardAnswer) => {
    // User click immediately interrupts voice guide
    if (isVoiceReading) {
      stopVoiceGuide();
    }
    setAnswers((prev) => ({ ...prev, [cardId]: val }));
  };

  const handleEvaluate = async () => {
    if (!activePreset || submitting) return;
    stopVoiceGuide();
    setSubmitting(true);
    try {
      const evaluated = await mockHealthApi.evaluateTriage({
        presetId: activePreset.id,
        cards: activePreset.cards.map((c) => ({
          id: c.id,
          shortLabel: c.shortLabel,
          question: c.question,
          severityHint: c.severityHint,
          answer: answers[c.id] ?? "unmeasured",
        })),
        freeText,
      });
      setResult(evaluated);
    } finally {
      setSubmitting(false);
    }
  };

  const answeredCount = activePreset
    ? activePreset.cards.filter((c) => Boolean(answers[c.id])).length
    : 0;

  if (!activePreset) return null;

  return (
    <div className="space-y-6">
      {/* Step 1: Pre-chat Surgery / Stage Selector (思路三) */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="clinical-card rounded-3xl p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-sky-100 text-sky-700 text-xs font-bold">
                1
              </span>
              <h2 className="text-base font-semibold text-slate-900">
                确认本次随访背景（术式与阶段）
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-1 ml-8">
              系统自动对齐阶段恢复标尺，无需您反复描述病史，也可手动切换。
            </p>
          </div>
          <div className="inline-flex items-center gap-2 rounded-full bg-sky-50 border border-sky-200/70 px-3 py-1 text-xs text-sky-800 self-start sm:self-center">
            <Sparkles className="h-3.5 w-3.5 text-sky-600" />
            <span>阶段预期：{activePreset.expectedSummary}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {presets.map((preset) => {
            const selected = preset.id === activePreset.id;
            return (
              <motion.button
                key={preset.id}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.99 }}
                onClick={() => handleSelectPreset(preset.id)}
                className={`relative text-left rounded-2xl p-4 border transition-all ${
                  selected
                    ? "bg-gradient-to-br from-sky-50/90 via-white to-cyan-50/70 border-sky-400 shadow-md shadow-sky-500/10"
                    : "bg-white border-slate-200/80 hover:border-sky-200"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                      selected
                        ? "bg-sky-600 text-white"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {preset.department}
                  </span>
                  <span className="text-xs font-medium text-sky-700">
                    {preset.stageLabel}
                  </span>
                </div>
                <div className="mt-2 font-semibold text-sm text-slate-900">
                  {preset.title}
                </div>
                <div className="mt-1 text-xs text-slate-500 line-clamp-1">
                  {preset.expectedSummary}
                </div>
              </motion.button>
            );
          })}
        </div>
      </motion.section>

      {/* Main Split Workspace: Left Triage Cards + Input / Right Live Result & SBAR */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Step 2 Voice-Highlighted Cards + Input */}
        <div className="lg:col-span-7 space-y-5">
          <div className="clinical-card rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-cyan-100 text-cyan-700 text-xs font-bold">
                    2
                  </span>
                  <h2 className="text-base font-semibold text-slate-900">
                    症状快速排查卡片
                  </h2>
                  <span className="text-xs text-slate-400 tabular-nums">
                    已选 {answeredCount}/{activePreset.cards.length}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1 ml-8">
                  语音读到哪张卡片，该卡片自动亮起青蓝/红光；随时点选可立即打断。
                </p>
              </div>

              {/* Voice Guide Button */}
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                onClick={startVoiceGuide}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-all ${
                  isVoiceReading
                    ? "bg-rose-500 text-white shadow-md shadow-rose-500/25"
                    : "bg-gradient-to-r from-sky-600 to-cyan-500 text-white shadow-md shadow-cyan-500/25"
                }`}
              >
                {isVoiceReading ? (
                  <>
                    <VolumeX className="h-4 w-4" />
                    <span>停止语音导读</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="h-4 w-4" />
                    <span>语音导读并高亮选项</span>
                  </>
                )}
              </motion.button>
            </div>

            {/* Cards List */}
            <div className="space-y-3">
              {activePreset.cards.map((card, idx) => {
                const isReading = readingIndex === idx;
                const isRedFlag = card.severityHint === "red_flag";
                const chosen = answers[card.id];

                // Active voice-reading card illuminates in bright cyan or alert red; others stay crisp white
                const highlightClasses = isReading
                  ? isRedFlag
                    ? "border-rose-500 bg-rose-50/45 shadow-glowRed voice-shimmer-red animate-shimmer scale-[1.01]"
                    : "border-cyan-500 bg-cyan-50/45 shadow-glowCyan voice-shimmer-cyan animate-shimmer scale-[1.01]"
                  : "border-slate-200/80 bg-white hover:border-sky-200";

                return (
                  <motion.div
                    key={card.id}
                    layout
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                    className={`relative rounded-2xl border-2 p-4 transition-all duration-300 ${highlightClasses}`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span
                            className={`text-xs font-bold px-2 py-0.5 rounded-md ${
                              isReading
                                ? isRedFlag
                                  ? "bg-rose-500 text-white"
                                  : "bg-cyan-600 text-white"
                                : isRedFlag
                                ? "bg-rose-50 text-rose-600"
                                : "bg-sky-50 text-sky-700"
                            }`}
                          >
                            {card.shortLabel}
                          </span>
                          {isRedFlag && (
                            <span className="text-[11px] font-medium text-rose-500">
                              重点红旗
                            </span>
                          )}
                          {isReading && (
                            <span
                              className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                                isRedFlag ? "text-rose-600" : "text-cyan-700"
                              }`}
                            >
                              <span className="inline-flex gap-0.5 items-end h-3">
                                <span className="w-0.5 h-2 bg-current animate-bounce rounded-full" />
                                <span className="w-0.5 h-3 bg-current animate-bounce [animation-delay:120ms] rounded-full" />
                                <span className="w-0.5 h-1.5 bg-current animate-bounce [animation-delay:240ms] rounded-full" />
                              </span>
                              正在朗读
                            </span>
                          )}
                        </div>
                        <p className="text-sm font-medium text-slate-800">
                          {card.question}
                        </p>
                      </div>

                      {/* 4-State Explicit Clinical Buttons */}
                      <div className="grid grid-cols-4 sm:flex items-center gap-1.5 shrink-0">
                        {ANSWER_OPTIONS.map((opt) => {
                          const isSelected = chosen === opt.value;
                          return (
                            <motion.button
                              key={opt.value}
                              whileTap={{ scale: 0.94 }}
                              onClick={() => handleSelectAnswer(card.id, opt.value)}
                              className={`h-10 sm:h-9 px-3 rounded-xl text-xs font-semibold border transition-all ${
                                isSelected
                                  ? opt.activeClass
                                  : "bg-white text-slate-600 border-slate-200 hover:border-sky-300 hover:text-sky-700"
                              }`}
                            >
                              {opt.label}
                            </motion.button>
                          );
                        })}
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>

            {/* Free-text / Voice Supplement + Submit */}
            <div className="pt-2 space-y-3">
              <label className="text-xs font-medium text-slate-500 block">
                补充说明（可选：也可直接语音口述其他不适或复查疑问）
              </label>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <input
                    type="text"
                    value={freeText}
                    onChange={(e) => setFreeText(e.target.value)}
                    placeholder="例如：饭后有点隐隐作痛，顺便问下周四复查需要空腹吗？"
                    className="w-full h-11 rounded-2xl border border-slate-200 bg-slate-50/70 pl-4 pr-11 text-sm text-slate-800 placeholder:text-slate-400 focus:bg-white focus:border-sky-400 focus:outline-none focus:ring-4 focus:ring-sky-500/10 transition"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setFreeText("胃镜做完两天一直隐隐作痛，体温还没量，没有黑便。")
                    }
                    title="填入模拟语音转写示例"
                    className="absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8 rounded-xl bg-white border border-slate-200 text-sky-600 hover:bg-sky-50 flex items-center justify-center transition"
                  >
                    <Mic className="h-4 w-4" />
                  </button>
                </div>
                <motion.button
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={handleEvaluate}
                  disabled={submitting}
                  className="h-11 px-6 rounded-2xl bg-slate-900 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-sky-700 disabled:opacity-60 transition shadow-sm"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>AI 研判中...</span>
                    </>
                  ) : (
                    <>
                      <Send className="h-4 w-4" />
                      <span>生成评估与回复</span>
                    </>
                  )}
                </motion.button>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Live Result + 4-Slot Anti-Hallucination SBAR Preview */}
        <div className="lg:col-span-5 space-y-4">
          <AnimatePresence mode="wait">
            {result ? (
              <motion.div
                key={`${result.riskLevel}-${result.latencyMs}`}
                initial={{ opacity: 0, y: 14, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ type: "spring", stiffness: 360, damping: 28 }}
                className="clinical-card rounded-3xl p-5 sm:p-6 space-y-5"
              >
                {/* Risk Header */}
                {(() => {
                  const meta = RISK_META[result.riskLevel];
                  const Icon = meta.icon;
                  return (
                    <div
                      className={`rounded-2xl border p-4 space-y-2.5 ${meta.panel}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${meta.badge}`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                          {meta.label}
                        </span>
                        <span className="text-[11px] text-slate-500 tabular-nums">
                          模拟耗时 {result.latencyMs}ms
                        </span>
                      </div>
                      <p className="text-sm text-slate-800 leading-relaxed font-medium">
                        {result.patientReply}
                      </p>
                    </div>
                  );
                })()}

                {/* 4-Slot Doctor Handoff Preview */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700">
                      同步医生端 · 四栏防幻觉摘要预览
                    </span>
                    <button
                      onClick={() => setShowDoctorSlot((v) => !v)}
                      className="text-xs text-sky-600 hover:underline"
                    >
                      {showDoctorSlot ? "收起" : "展开"}
                    </button>
                  </div>

                  {showDoctorSlot && (
                    <div className="space-y-2.5 text-xs">
                      <div className="rounded-xl bg-rose-50/50 border border-rose-100 p-3">
                        <div className="font-semibold text-rose-700 mb-1">
                          阳性异常（{result.handoff.confirmedPositive.length}）
                        </div>
                        {result.handoff.confirmedPositive.length ? (
                          <ul className="list-disc pl-4 space-y-0.5 text-slate-700">
                            {result.handoff.confirmedPositive.map((item) => (
                              <li key={item}>{item}</li>
                            ))}
                          </ul>
                        ) : (
                          <span className="text-slate-400">暂无明确阳性症状</span>
                        )}
                      </div>

                      <div className="rounded-xl bg-emerald-50/50 border border-emerald-100 p-3">
                        <div className="font-semibold text-emerald-700 mb-1">
                          明确否认（{result.handoff.confirmedNegative.length}）
                        </div>
                        {result.handoff.confirmedNegative.length ? (
                          <ul className="list-disc pl-4 space-y-0.5 text-slate-700">
                            {result.handoff.confirmedNegative.map((item) => (
                              <li key={item}>{item}</li>
                            ))}
                          </ul>
                        ) : (
                          <span className="text-slate-400">暂无明确否认项</span>
                        )}
                      </div>

                      <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3">
                        <div className="font-semibold text-slate-700 mb-1">
                          未测 / 线上无法评估缺口（{result.handoff.unassessedOrMissing.length}）
                        </div>
                        <ul className="list-disc pl-4 space-y-0.5 text-slate-600">
                          {result.handoff.unassessedOrMissing.map((item) => (
                            <li key={item}>{item}</li>
                          ))}
                        </ul>
                      </div>

                      <div className="rounded-xl bg-sky-50/60 border border-sky-100 p-3 text-slate-700 leading-relaxed">
                        <span className="font-semibold text-sky-800">临床印象：</span>
                        {result.handoff.clinicalImpression}
                      </div>
                    </div>
                  )}
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="placeholder"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="clinical-card rounded-3xl p-6 space-y-4 border-dashed border-sky-200/80"
              >
                <div className="h-11 w-11 rounded-2xl bg-sky-50 text-sky-600 flex items-center justify-center">
                  <Sparkles className="h-5 w-5" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-base font-semibold text-slate-900">
                    实时分诊与防幻觉预览区
                  </h3>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    试试点击左侧任意排查卡片（例如在「黑便 / 呕血」勾选「有」，或全部选「无」），再点击「生成评估与回复」，即可体验：
                  </p>
                </div>
                <ul className="space-y-2 text-xs text-slate-600">
                  <li className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-cyan-500" />
                    点击顶部「语音导读并高亮选项」体验青蓝/珊瑚红呼吸高亮
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                    勾选高危红旗即时切为急诊红牌极简指引
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    未勾选或线上无法查体项自动进入独立缺口栏，绝不脑补阴性
                  </li>
                </ul>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};
