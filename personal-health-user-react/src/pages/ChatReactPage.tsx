import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUp,
  ChevronDown,
  Image as ImageIcon,
  Loader2,
  MessageSquare,
  Mic,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Sparkles,
} from "lucide-react";

interface ThoughtStep {
  label: string;
  detail: string;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  thoughts?: ThoughtStep[];
  visibleThoughts?: number;
  thinkingMs?: number;
  isThinking?: boolean;
  quickReplies?: string[];
}

interface ThreadItem {
  id: string;
  title: string;
  time: string;
  messages: ChatMessage[];
  round: number;
}

const SUGGESTIONS = [
  { title: "术后隐痛排查", prompt: "昨晚开始上腹有点隐隐作痛，需要去医院吗？" },
  { title: "化验单指标咨询", prompt: "体检报告空腹血糖 11.21 偏高，该怎么处理？" },
  { title: "日常用药与饮食", prompt: "出院后这几天饮食和服药有什么需要注意的？" },
  { title: "发热症状评估", prompt: "今天有点低烧 37.9℃，还有些乏力。" },
];

const INITIAL_THREADS: ThreadItem[] = [
  {
    id: "t-new",
    title: "新对话",
    time: "刚刚",
    messages: [],
    round: 0,
  },
  {
    id: "t-demo-1",
    title: "化验单血糖偏高咨询",
    time: "昨天",
    round: 2,
    messages: [
      { id: "m1", role: "user", content: "昨天查的空腹血糖 11.21，是不是很严重？" },
      {
        id: "m2",
        role: "assistant",
        thinkingMs: 1200,
        thoughts: [
          { label: "定位指标", detail: "读取空腹血糖 11.21 mmol/L，高于参考上限 6.1" },
          { label: "补充追问", detail: "需确认既往血糖史及近期口渴、多尿等伴随表现" },
        ],
        content:
          "11.21 mmol/L 确实明显高于空腹参考范围（3.9–6.1），但单次升高可能受术后应激或输液影响。\n\n为了更准确帮您判断，请问您**以前有没有高血糖或糖尿病史**？这两天有没有明显口渴或乏力？",
        quickReplies: ["以前没有糖尿病，也没觉得口渴", "有轻度糖尿病史，最近有点口干"],
      },
    ],
  },
  {
    id: "t-demo-2",
    title: "出院后饮食恢复建议",
    time: "3 天前",
    round: 1,
    messages: [
      { id: "m3", role: "user", content: "术后第 2 天可以喝小米粥吗？" },
      {
        id: "m4",
        role: "assistant",
        thinkingMs: 950,
        thoughts: [
          { label: "核对阶段", detail: "结合消化道术后早期饮食过渡原则" },
          { label: "生成建议", detail: "温凉流质循序渐进，具体以出院书面医嘱为准" },
        ],
        content:
          "如果出院医嘱已允许进食流质，通常可从少量温凉米汤开始，观察无腹胀或不适后再过渡到稀粥。\n\n请问您今天进食流质后，有没有出现**反酸、恶心或腹胀**？",
        quickReplies: ["喝完挺舒服，没有不适", "稍微有点反酸"],
      },
    ],
  },
];

interface SimulatedReply {
  thoughts: ThoughtStep[];
  content: string;
  quickReplies?: string[];
  nextRound: number;
}

/**
 * Pure-frontend commercial ReAct & iterative follow-up simulator.
 * Concise, natural responses with minimal collapsible thought trace.
 */
function simulateReply(userText: string, round: number): SimulatedReply {
  const t = userText.trim();
  // Strip negated clinical terms before keyword checks so "没有黑便/没恶心" never false-triggers
  const affirmed = t.replace(
    /(没有|没|无|并非|不是)(明显)?(黑便|柏油|呕血|吐血|胸痛|喘不上气|呼吸困难|昏厥|发烧|发热|恶心|乏力|糖尿病|口渴)/g,
    ""
  );

  // Red-flag urgent interruption
  if (/黑便|柏油|呕血|吐血|胸痛|喘不上气|呼吸困难|昏厥/.test(affirmed)) {
    return {
      thoughts: [
        { label: "识别风险", detail: "检测到疑似高危急症描述，优先执行安全核验" },
        { label: "策略决策", detail: "立即终止常规追问，给出简洁明确的就医提示" },
      ],
      content:
        "您提到的黑便、出血或胸闷气促属于需要立刻重视的紧急信号。\n\n建议您**立即由家人陪同前往医院急诊或拨打 120**，途中保持静卧休息、暂禁饮食，无需再做其他线上排查。",
      nextRound: round + 1,
    };
  }

  // Glucose / lab question
  if (/血糖|11\.21|化验|体检|报告/.test(t) && round === 0) {
    return {
      thoughts: [
        { label: "理解诉求", detail: "关注空腹血糖偏高，需区分短暂应激与基础高血糖" },
        { label: "生成追问", detail: "先确认既往糖史与近期口渴/乏力情况" },
      ],
      content:
        "单次空腹血糖 11.21 mmol/L 确实偏高，但术后应激、输液或空腹时间不足都可能引起短暂波动。\n\n方便补充一下吗：**您以前有没有糖尿病史？这两天有没有明显口渴、尿多或头晕？**",
      quickReplies: [
        "以前没有糖尿病，也没觉得口渴，今早测降到 6.4 了",
        "有糖尿病史，最近有点口干",
        "不清楚，还没复测过血糖",
      ],
      nextRound: 1,
    };
  }

  // Glucose follow-up round
  if (/糖尿病|口渴|口干|6\.4|复测/.test(t)) {
    const reassuring = /没有糖尿病|6\.4/.test(t);
    return {
      thoughts: [
        { label: "整合信息", detail: reassuring ? "无糖史且指标明显回落，倾向短暂波动" : "存在糖史或症状提示，建议医生核对方案" },
        { label: "输出结论", detail: "生成清晰居家观察与复诊建议" },
      ],
      content: reassuring
        ? "结合您既往无糖尿病史、无明显口渴乏力，且今早复测已回落到 6.4 mmol/L，这次偏高很可能是短暂的应激波动。\n\n这几天保持清淡规律饮食并继续记录空腹血糖，下次复诊带给医生看即可。"
        : "明白，这个信息很重要。建议您近期继续记录早晚指尖血糖，并尽快联系主治或内分泌医生核对饮食与用药方案，**请勿自行加减药量**。",
      quickReplies: ["好的，那饮食上有什么建议？", "明白了，谢谢"],
      nextRound: round + 1,
    };
  }

  // Round 0: Initial symptom -> First targeted follow-up
  if (round === 0) {
    return {
      thoughts: [
        { label: "分析主诉", detail: "提取症状部位与发生时间，评估潜在风险范围" },
        { label: "识别缺口", detail: "尚缺关键红旗排查（黑便/呕血）与疼痛变化趋势" },
        { label: "定向追问", detail: "先抛出 1 个最核心的问题，降低患者回答负担" },
      ],
      content:
        "收到您的描述，轻微隐痛有时会出现在恢复期，但我们需要先排除几个关键风险点。\n\n请问您最近**大便颜色正常吗（有没有发黑）**？另外，今天的痛感和昨天相比是**减轻了还是加重了**？",
      quickReplies: [
        "大便正常，痛感差不多，还没测体温",
        "没有黑便，但感觉比昨天更痛了一点",
        "大便有点发黑，还有点心慌",
      ],
      nextRound: 1,
    };
  }

  // Round 1: Second targeted follow-up (Temperature & accompanying symptoms)
  if (round === 1) {
    return {
      thoughts: [
        { label: "更新状态", detail: "已排除明显出血红旗，继续核查感染与进展信号" },
        { label: "二次追问", detail: "补充确认体温数值及是否伴随恶心、冷汗" },
      ],
      content:
        "好的，没有黑便和呕血让我先放心了不少。为了进一步帮您判断是否需要线下复查，我们再确认最后一项：\n\n您方便现在测一下**体温**吗？有没有伴随**发烧、恶心或出冷汗**？",
      quickReplies: [
        "体温 36.7℃，痛感比刚才轻了，也没恶心",
        "刚测 38.2℃，而且肚子痛一直没减轻",
        "手边没体温计，但觉得有点发烫乏力",
      ],
      nextRound: 2,
    };
  }

  // Round 2+: Concise Final Guidance
  const needDoctor = /38|发烧|发烫|没减轻|更痛|乏力|恶心/.test(affirmed);
  return {
    thoughts: [
      { label: "综合判断", detail: needDoctor ? "存在发热或疼痛未缓解，偏离平稳预期" : "核心红旗已排除，体温正常且症状减轻" },
      { label: "整理建议", detail: "生成清晰行动指引，并保留线下查体提示" },
    ],
    content: needDoctor
      ? "综合您这几轮的反馈，虽然没有黑便出血，但**发热或疼痛持续未缓解**需要医生进一步排查原因。\n\n建议您**尽快联系主治团队或前往门诊复查**，去医院前不要自行服用止痛药或退烧药，以免掩盖真实体征。"
      : "综合刚才的几轮确认，您目前**无黑便出血、体温平稳、不适也在逐渐减轻**，整体处于良好的恢复节奏。\n\n继续保持清淡饮食和充足休息，按计划记录早晚体温即可；如果后续出现疼痛突然加重或发热，随时回来告诉我。",
    quickReplies: ["继续聊聊饮食注意事项", "开启新咨询"],
    nextRound: round + 1,
  };
}

export const ChatReactPage: React.FC = () => {
  const [threads, setThreads] = useState<ThreadItem[]>(INITIAL_THREADS);
  const [activeId, setActiveId] = useState<string>("t-new");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [deepThink, setDeepThink] = useState(true);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [expandedThoughtIds, setExpandedThoughtIds] = useState<Record<string, boolean>>({});
  const endRef = useRef<HTMLDivElement | null>(null);
  const timersRef = useRef<number[]>([]);

  const activeThread = threads.find((t) => t.id === activeId) ?? threads[0];

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeThread?.messages.length, busy]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  const handleNewThread = () => {
    clearTimers();
    setBusy(false);
    const id = `t-${Date.now()}`;
    const fresh: ThreadItem = { id, title: "新对话", time: "刚刚", messages: [], round: 0 };
    setThreads((prev) => [fresh, ...prev]);
    setActiveId(id);
  };

  const updateActiveThread = (updater: (thread: ThreadItem) => ThreadItem) => {
    setThreads((prev) => prev.map((t) => (t.id === activeId ? updater(t) : t)));
  };

  const handleSend = (raw: string) => {
    const text = raw.trim();
    if (!text || busy) return;

    if (text === "开启新咨询") {
      handleNewThread();
      return;
    }

    setInput("");
    setBusy(true);

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: text,
    };

    const plan = simulateReply(text, activeThread.round);
    const botId = `a-${Date.now() + 1}`;
    const showThoughts = deepThink && plan.thoughts.length > 0;

    const botPlaceholder: ChatMessage = {
      id: botId,
      role: "assistant",
      content: "",
      thoughts: showThoughts ? plan.thoughts : undefined,
      visibleThoughts: showThoughts ? 1 : 0,
      isThinking: true,
    };

    if (showThoughts) {
      setExpandedThoughtIds((prev) => ({ ...prev, [botId]: true }));
    }

    const nextTitle =
      activeThread.messages.length === 0
        ? text.length > 14
          ? `${text.slice(0, 14)}...`
          : text
        : activeThread.title;

    updateActiveThread((th) => ({
      ...th,
      title: nextTitle,
      time: "刚刚",
      messages: [...th.messages, userMsg, botPlaceholder],
    }));

    const stepGap = showThoughts ? 460 : 320;
    if (showThoughts) {
      plan.thoughts.forEach((_, idx) => {
        if (idx === 0) return;
        const timer = window.setTimeout(() => {
          updateActiveThread((th) => ({
            ...th,
            messages: th.messages.map((m) =>
              m.id === botId ? { ...m, visibleThoughts: idx + 1 } : m
            ),
          }));
        }, idx * stepGap);
        timersRef.current.push(timer);
      });
    }

    const totalMs = showThoughts ? plan.thoughts.length * stepGap + 240 : 420;
    const finishTimer = window.setTimeout(() => {
      updateActiveThread((th) => ({
        ...th,
        round: plan.nextRound,
        messages: th.messages.map((m) =>
          m.id === botId
            ? {
                ...m,
                isThinking: false,
                visibleThoughts: plan.thoughts.length,
                thinkingMs: totalMs,
                content: plan.content,
                quickReplies: plan.quickReplies,
              }
            : m
        ),
      }));
      setBusy(false);
    }, totalMs);
    timersRef.current.push(finishTimer);
  };

  const toggleThought = (id: string) => {
    setExpandedThoughtIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const isEmpty = activeThread.messages.length === 0;

  return (
    <div className="clinical-card overflow-hidden flex h-[calc(100vh-148px)] min-h-[600px]">
      {/* Left Slim Conversation Sidebar (ChatGPT / Doubao Style) */}
      <AnimatePresence initial={false}>
        {sidebarOpen && (
          <motion.aside
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 248, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="hidden md:flex shrink-0 flex-col border-r border-slate-100 bg-slate-50/70 overflow-hidden"
          >
            <div className="p-3.5">
              <button
                type="button"
                onClick={handleNewThread}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-white border border-slate-200/90 px-3.5 py-2.5 text-sm font-medium text-slate-800 shadow-2xs hover:border-sky-300 hover:text-sky-700 transition"
              >
                <Plus className="h-4 w-4 text-sky-600" />
                开启新对话
              </button>
            </div>

            <div className="px-3.5 pb-1.5 text-[11px] font-medium text-slate-400">近期对话</div>
            <div className="flex-1 overflow-y-auto px-2.5 pb-4 space-y-1">
              {threads.map((th) => {
                const active = th.id === activeId;
                return (
                  <button
                    key={th.id}
                    type="button"
                    onClick={() => {
                      clearTimers();
                      setBusy(false);
                      setActiveId(th.id);
                    }}
                    className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left transition ${
                      active
                        ? "bg-white text-sky-700 shadow-2xs border border-sky-100"
                        : "text-slate-600 hover:bg-white/70 hover:text-slate-900"
                    }`}
                  >
                    <MessageSquare className="h-4 w-4 shrink-0 opacity-70" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-medium">{th.title}</div>
                      <div className="text-[10px] text-slate-400">{th.time}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Center Clean Commercial Chat Canvas */}
      <div className="flex-1 flex flex-col bg-white/85 min-w-0">
        {/* Minimal Top Header */}
        <div className="h-13 px-4 border-b border-slate-100 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSidebarOpen((v) => !v)}
              aria-label="切换侧边栏"
              className="hidden md:inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition"
            >
              {sidebarOpen ? (
                <PanelLeftClose className="h-4 w-4" />
              ) : (
                <PanelLeftOpen className="h-4 w-4" />
              )}
            </button>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-slate-50 border border-slate-200/70 px-3 py-1 text-xs font-semibold text-slate-700">
              <Sparkles className="h-3.5 w-3.5 text-sky-500" />
              智康 AI 助手
              <span className="text-slate-300">|</span>
              <span className="font-normal text-slate-500">
                {deepThink ? "深度思考" : "极速回复"}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleNewThread}
            className="md:hidden inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600"
          >
            <Plus className="h-3.5 w-3.5" />
            新对话
          </button>
        </div>

        {/* Message Area OR Centered Empty Welcome */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6">
          {isEmpty ? (
            <div className="h-full max-w-2xl mx-auto flex flex-col items-center justify-center text-center py-8">
              <motion.div
                initial={{ scale: 0.92, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.3 }}
                className="h-14 w-14 rounded-2xl bg-gradient-to-br from-sky-500 via-cyan-500 to-teal-400 text-white flex items-center justify-center shadow-lg shadow-sky-500/20"
              >
                <Sparkles className="h-7 w-7" />
              </motion.div>

              <h1 className="mt-5 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                有什么健康问题，随时问我
              </h1>
              <p className="mt-2 text-sm text-slate-500">
                支持症状多轮追问、报告解读与日常康复咨询
              </p>

              <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-3 w-full">
                {SUGGESTIONS.map((item) => (
                  <button
                    key={item.title}
                    type="button"
                    onClick={() => handleSend(item.prompt)}
                    className="group rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 text-left hover:border-sky-300 hover:bg-sky-50/40 transition shadow-2xs"
                  >
                    <div className="text-xs font-semibold text-slate-800 group-hover:text-sky-700">
                      {item.title}
                    </div>
                    <div className="mt-1 text-xs text-slate-500 line-clamp-1">
                      {item.prompt}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="max-w-3xl mx-auto py-6 space-y-6">
              {activeThread.messages.map((msg, idx) => {
                const isUser = msg.role === "user";
                const isLatest = idx === activeThread.messages.length - 1;
                const expanded = !!expandedThoughtIds[msg.id];
                const visibleThoughts =
                  msg.thoughts?.slice(0, msg.visibleThoughts ?? msg.thoughts.length) ?? [];

                return (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2 }}
                    className={isUser ? "flex justify-end" : "flex gap-3.5 items-start"}
                  >
                    {!isUser && (
                      <div className="mt-0.5 h-8 w-8 shrink-0 rounded-full bg-gradient-to-br from-sky-500 to-cyan-500 text-white flex items-center justify-center shadow-xs">
                        <Sparkles className="h-4 w-4" />
                      </div>
                    )}

                    {isUser ? (
                      <div className="max-w-[80%] rounded-3xl rounded-tr-md bg-sky-50 border border-sky-100 px-4.5 py-3 text-sm leading-relaxed text-slate-900">
                        {msg.content}
                      </div>
                    ) : (
                      <div className="flex-1 min-w-0 space-y-2.5">
                        {/* Subtle Commercial Thinking Pill (Doubao / DeepSeek Style) */}
                        {msg.thoughts && msg.thoughts.length > 0 && (
                          <div>
                            <button
                              type="button"
                              onClick={() => toggleThought(msg.id)}
                              className="inline-flex items-center gap-1.5 rounded-full bg-slate-100/90 hover:bg-slate-200/70 px-3 py-1 text-xs font-medium text-slate-600 transition"
                            >
                              {msg.isThinking ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-600" />
                              ) : (
                                <Sparkles className="h-3.5 w-3.5 text-sky-500" />
                              )}
                              <span>
                                {msg.isThinking
                                  ? "深度思考中..."
                                  : `已深度思考（${((msg.thinkingMs ?? 1100) / 1000).toFixed(1)} 秒）`}
                              </span>
                              <ChevronDown
                                className={`h-3.5 w-3.5 text-slate-400 transition-transform ${
                                  expanded ? "rotate-180" : "rotate-0"
                                }`}
                              />
                            </button>

                            <AnimatePresence initial={false}>
                              {expanded && (
                                <motion.div
                                  initial={{ height: 0, opacity: 0 }}
                                  animate={{ height: "auto", opacity: 1 }}
                                  exit={{ height: 0, opacity: 0 }}
                                  className="overflow-hidden"
                                >
                                  <div className="mt-2 ml-1 border-l-2 border-slate-200 pl-3.5 py-0.5 space-y-1.5">
                                    {visibleThoughts.map((step, sIdx) => (
                                      <motion.div
                                        key={`${msg.id}-s-${sIdx}`}
                                        initial={{ opacity: 0, x: -4 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        className="text-xs leading-relaxed text-slate-500"
                                      >
                                        <span className="font-semibold text-slate-600">
                                          {step.label}：
                                        </span>
                                        {step.detail}
                                      </motion.div>
                                    ))}
                                  </div>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        )}

                        {/* Clean Borderless Assistant Reply */}
                        {!msg.isThinking && (
                          <div className="text-sm sm:text-[15px] leading-7 text-slate-800 whitespace-pre-line">
                            {msg.content.replace(/\*\*/g, "")}
                          </div>
                        )}

                        {/* Minimal Follow-up Quick Reply Pills (Only on latest message) */}
                        {!msg.isThinking && isLatest && msg.quickReplies && msg.quickReplies.length > 0 && (
                          <div className="flex flex-wrap gap-2 pt-1.5">
                            {msg.quickReplies.map((reply) => (
                              <button
                                key={reply}
                                type="button"
                                disabled={busy}
                                onClick={() => handleSend(reply)}
                                className="rounded-full border border-slate-200/90 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:border-sky-300 hover:bg-sky-50/60 hover:text-sky-700 disabled:opacity-50 transition"
                              >
                                {reply}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </motion.div>
                );
              })}
              <div ref={endRef} />
            </div>
          )}
        </div>

        {/* Bottom Floating Capsule Composer (ChatGPT / Doubao Style) */}
        <div className="px-4 sm:px-6 pb-4 pt-2 shrink-0">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend(input);
            }}
            className="max-w-3xl mx-auto rounded-3xl border border-slate-200/90 bg-white shadow-soft focus-within:border-sky-400 focus-within:ring-2 focus-within:ring-sky-100 transition p-2.5 pl-4"
          >
            <input
              type="text"
              value={input}
              disabled={busy}
              onChange={(e) => setInput(e.target.value)}
              placeholder="发消息，描述症状或上传报告咨询..."
              className="w-full bg-transparent text-sm text-slate-800 placeholder:text-slate-400 outline-none py-1.5"
            />

            <div className="mt-1.5 flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setDeepThink((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium transition ${
                    deepThink
                      ? "border-sky-300 bg-sky-50 text-sky-700"
                      : "border-slate-200 bg-slate-50 text-slate-500 hover:text-slate-700"
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  深度思考
                </button>
                <button
                  type="button"
                  title="上传图片（演示占位）"
                  className="h-8 w-8 inline-flex items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition"
                >
                  <ImageIcon className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  title="语音输入（演示占位）"
                  className="h-8 w-8 inline-flex items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition"
                >
                  <Mic className="h-4 w-4" />
                </button>
              </div>

              <button
                type="submit"
                disabled={busy || !input.trim()}
                aria-label="发送消息"
                className="h-8 w-8 inline-flex items-center justify-center rounded-full bg-gradient-to-r from-sky-600 to-cyan-500 text-white shadow-xs hover:brightness-105 disabled:opacity-40 transition"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowUp className="h-4 w-4" />}
              </button>
            </div>
          </form>
          <p className="mt-2 text-center text-[11px] text-slate-400">
            AI 回复仅供健康参考，不替代临床医生面诊
          </p>
        </div>
      </div>
    </div>
  );
};
