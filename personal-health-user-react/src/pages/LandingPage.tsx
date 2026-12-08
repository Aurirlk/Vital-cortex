import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  ArrowRight,
  CalendarCheck2,
  CheckCircle2,
  ClipboardList,
  FileSearch,
  HeartPulse,
  Lock,
  Mic,
  Phone,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  UserRound,
  Volume2,
  X,
} from "lucide-react";
import type { NavTab } from "../services/apiContract";

interface LandingPageProps {
  onEnterWorkspace: (tab?: NavTab) => void;
}

type ScenarioId = "postop" | "chronic" | "lab";

const SCENARIOS: Array<{
  id: ScenarioId;
  label: string;
  tag: string;
  title: string;
  desc: string;
  patientSteps: string[];
  doctorValue: string;
  targetTab: NavTab;
}> = [
  {
    id: "postop",
    label: "术后居家康复",
    tag: "消化内镜 / 胃肠外科",
    title: "出院后黄金 14 天，每天 30 秒声画联动排查",
    desc: "系统自动匹配您的术式与术后天数（如胃早癌 ESD 术后第 2 天），以适老化语音逐项导读高危红旗信号，患者轻点「有 / 无 / 未测 / 没注意」即可完成上报。",
    patientSteps: [
      "自动加载术式专属恢复预期，无需反复口述病史",
      "语音朗读到哪一张症状卡，卡片即刻亮起青蓝/珊瑚红微光",
      "一旦勾选黑便、呕血等高危红旗，秒级切换极简急诊指引",
    ],
    doctorValue: "自动生成「阳性 / 明确否认 / 未测与不可查缺口 / 临床印象」四栏防幻觉交接单，医生 5 秒掌握重点。",
    targetTab: "consult",
  },
  {
    id: "chronic",
    label: "慢病日常管理",
    tag: "血糖 / 血压 / 用药随访",
    title: "每日打卡轻量化，趋势变化一目了然",
    desc: "将零散的体温、心率、指尖血糖与服药节点整合到清爽的今日时间轴中，异常波动自动提醒并在复诊前一键汇总。",
    patientSteps: [
      "快捷语一键完成体温与用药打卡，老人也能轻松操作",
      "体征卡片自带迷你趋势曲线，恢复进展清晰可见",
      "门诊复查倒计时与携带资料清单提前温馨提示",
    ],
    doctorValue: "结构化汇总出院后连续体征与依从性记录，告别门诊口头回忆不准。",
    targetTab: "followup",
  },
  {
    id: "lab",
    label: "化验影像复查",
    tag: "OCR 降噪提纯",
    title: "5 万字冗长化验单，自动浓缩为 400 字异常精华",
    desc: "拍照或上传 PDF 报告后，系统自动剥离数十项正常参考噪音，将偏高/偏低指标映射到直观的红绿参考区间条上，复诊沟通效率倍增。",
    patientSteps: [
      "自动过滤正常项，仅在首屏突出显示需关注的偏高/偏低指标",
      "可视化参考区间进度条，一眼看清指标偏离程度",
      "已归档的正常项目随时可展开查阅，信息零丢失",
    ],
    doctorValue: "将原始化验噪音压缩超 99%，并与影像报告摘要对齐呈现给主治团队。",
    targetTab: "reports",
  },
];

const HERO_DEMO_CARDS = [
  {
    id: "demo-1",
    title: "黑便 / 呕血",
    question: "大便有没有发黑像柏油一样，或出现呕血？",
    isRedFlag: true,
    voiceText: "正在朗读第 1 项高危红旗排查...",
  },
  {
    id: "demo-2",
    title: "腹痛变化趋势",
    question: "肚子隐痛相比昨天是不是一直没减轻，或加重了？",
    isRedFlag: false,
    voiceText: "正在朗读第 2 项恢复趋势排查...",
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({ onEnterWorkspace }) => {
  const [heroDemoIdx, setHeroDemoIdx] = useState(0);
  const [activeScenario, setActiveScenario] = useState<ScenarioId>("postop");
  const [loginOpen, setLoginOpen] = useState(false);
  const [loginMode, setLoginMode] = useState<"phone" | "code">("phone");
  const [phone, setPhone] = useState("138 **** 6029");
  const [verifyCode, setVerifyCode] = useState("2026");

  // Auto-cycle the signature voice-guided highlight preview in Hero
  useEffect(() => {
    const timer = window.setInterval(() => {
      setHeroDemoIdx((prev) => (prev + 1) % HERO_DEMO_CARDS.length);
    }, 3000);
    return () => window.clearInterval(timer);
  }, []);

  const currentScenario =
    SCENARIOS.find((s) => s.id === activeScenario) ?? SCENARIOS[0];

  return (
    <div className="aurora-canvas min-h-screen flex flex-col text-slate-900">
      {/* Sticky Official Frosted Navbar */}
      <header className="sticky top-0 z-40 glass-panel border-b border-slate-200/70">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <a href="#top" className="flex items-center gap-3 group">
            <motion.div
              whileHover={{ rotate: 8, scale: 1.05 }}
              transition={{ type: "spring", stiffness: 420, damping: 24 }}
              className="h-9 w-9 rounded-xl bg-gradient-to-br from-sky-500 via-cyan-500 to-teal-400 text-white flex items-center justify-center shadow-md shadow-sky-500/20"
            >
              <Activity className="h-5 w-5" />
            </motion.div>
            <div className="leading-tight">
              <div className="flex items-center gap-2">
                <span className="font-bold tracking-tight text-slate-900 text-base">
                  VitalPulse
                </span>
                <span className="rounded-full bg-sky-50 border border-sky-200/80 px-2 py-0.5 text-[11px] font-medium text-sky-700">
                  智康云
                </span>
              </div>
              <div className="hidden sm:block text-[11px] text-slate-500">
                智能术后康复与个人健康随访平台
              </div>
            </div>
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#features" className="hover:text-sky-600 transition-colors">
              核心能力
            </a>
            <a href="#scenarios" className="hover:text-sky-600 transition-colors">
              适用场景
            </a>
            <a href="#workflow" className="hover:text-sky-600 transition-colors">
              医患闭环
            </a>
            <a href="#safety" className="hover:text-sky-600 transition-colors">
              临床安全
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setLoginOpen(true)}
              className="rounded-full border border-slate-200/90 bg-white/90 px-4 py-1.5 text-sm font-medium text-slate-700 hover:border-sky-300 hover:text-sky-700 transition"
            >
              患者登录
            </button>
            <button
              type="button"
              onClick={() => onEnterWorkspace("overview")}
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-sky-600 to-cyan-500 px-4 py-1.5 text-sm font-semibold text-white shadow-md shadow-sky-500/20 hover:brightness-105 active:scale-[0.98] transition"
            >
              进入工作台
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* SECTION 1: Full-Bleed Bright Clinical Tech Hero */}
      <section id="top" className="relative overflow-hidden pt-12 pb-16 sm:pt-16 sm:pb-24">
        {/* Decorative luminous backdrop orbs */}
        <div
          aria-hidden
          className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 h-[420px] w-[780px] rounded-full bg-gradient-to-r from-sky-200/45 via-cyan-100/40 to-emerald-100/35 blur-3xl"
        />

        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Hero Left Copy */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="lg:col-span-6 space-y-6"
            >
              <div className="inline-flex items-center gap-2 rounded-full border border-sky-200/80 bg-white/90 px-3.5 py-1.5 text-xs font-medium text-sky-700 shadow-xs">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-sky-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-sky-500" />
                </span>
                VitalPulse 2.0 · 明亮临床科技 · 声画联动 AI 随访
              </div>

              <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 leading-[1.15]">
                让每一次术后康复，
                <br />
                都
                <span className="bg-gradient-to-r from-sky-600 via-cyan-500 to-teal-500 bg-clip-text text-transparent">
                  清晰、温暖、零遗漏
                </span>
              </h1>

              <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
                面向居家康复患者与院内随访团队打造的新一代数字健康空间。通过
                <strong className="font-semibold text-slate-800">语音导读高亮排查</strong>、
                <strong className="font-semibold text-slate-800">四态防脑补分诊</strong>与
                <strong className="font-semibold text-slate-800">检验报告异常提纯</strong>
                ，把复杂的医学沟通变得像呼吸一样自然。
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onEnterWorkspace("overview")}
                  className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-sky-600 to-cyan-500 px-6 py-3.5 text-sm sm:text-base font-semibold text-white shadow-lg shadow-sky-500/25 hover:brightness-105 active:scale-[0.98] transition"
                >
                  立即体验患者工作台
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onEnterWorkspace("consult")}
                  className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white/95 px-5 py-3.5 text-sm sm:text-base font-semibold text-slate-700 shadow-soft hover:border-sky-300 hover:text-sky-700 transition"
                >
                  <Volume2 className="h-4 w-4 text-sky-600" />
                  体验 AI 语音导读
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs font-medium text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                  适老化大字与声画同步
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                  四栏医生端防幻觉摘要
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                  预留院内 Java / FastAPI 接线
                </span>
              </div>
            </motion.div>

            {/* Hero Right Live Interactive Floating UI Showcase */}
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.1 }}
              className="lg:col-span-6 relative"
            >
              <div className="relative mx-auto max-w-lg lg:max-w-none">
                {/* Main Preview Card: Live Voice-Guided Highlight Simulator */}
                <div className="clinical-card p-5 sm:p-6 relative z-10 border-white/90 shadow-xl shadow-sky-900/5">
                  <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-100">
                    <div className="flex items-center gap-2.5">
                      <div className="h-8 w-8 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
                        <Mic className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-slate-900">
                          AI 声画联动症状排查 · 实时演示
                        </div>
                        <div className="text-[11px] text-slate-400">
                          胃早癌 ESD 术后第 2 天 · 读到哪项自动亮起
                        </div>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 border border-sky-200/80 px-2.5 py-1 text-[11px] font-semibold text-sky-700">
                      <span className="flex gap-0.5 items-end h-3">
                        <motion.span
                          animate={{ height: ["35%", "100%", "45%"] }}
                          transition={{ repeat: Infinity, duration: 0.9 }}
                          className="w-0.5 rounded-full bg-sky-500"
                        />
                        <motion.span
                          animate={{ height: ["90%", "30%", "85%"] }}
                          transition={{ repeat: Infinity, duration: 0.75 }}
                          className="w-0.5 rounded-full bg-cyan-500"
                        />
                        <motion.span
                          animate={{ height: ["45%", "95%", "35%"] }}
                          transition={{ repeat: Infinity, duration: 1.05 }}
                          className="w-0.5 rounded-full bg-sky-500"
                        />
                      </span>
                      语音导读中
                    </span>
                  </div>

                  {/* Cycling Cards */}
                  <div className="mt-4 space-y-3">
                    {HERO_DEMO_CARDS.map((card, idx) => {
                      const active = heroDemoIdx === idx;
                      const glowClass = active
                        ? card.isRedFlag
                          ? "voice-shimmer-red border-rose-400 shadow-glowRed"
                          : "voice-shimmer-cyan border-sky-400 shadow-glowCyan"
                        : "bg-white border-slate-200/80";

                      return (
                        <motion.div
                          key={card.id}
                          animate={{ scale: active ? 1.015 : 1 }}
                          transition={{ type: "spring", stiffness: 320, damping: 26 }}
                          onClick={() => setHeroDemoIdx(idx)}
                          className={`cursor-pointer rounded-2xl border p-4 transition-all ${glowClass}`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span
                                className={`rounded-md px-2 py-0.5 text-xs font-semibold ${
                                  card.isRedFlag
                                    ? "bg-rose-50 text-rose-600"
                                    : "bg-sky-50 text-sky-700"
                                }`}
                              >
                                {card.title}
                              </span>
                              {card.isRedFlag && (
                                <span className="text-[11px] font-medium text-rose-500">
                                  重点红旗
                                </span>
                              )}
                            </div>
                            {active && (
                              <span
                                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                  card.isRedFlag
                                    ? "bg-rose-500 text-white"
                                    : "bg-sky-600 text-white"
                                }`}
                              >
                                <Volume2 className="h-3 w-3" />
                                正在朗读
                              </span>
                            )}
                          </div>
                          <p className="mt-2 text-xs sm:text-sm text-slate-700">
                            {card.question}
                          </p>
                          <div className="mt-3 flex items-center gap-1.5">
                            {["有", "无", "未测", "没注意"].map((opt) => (
                              <span
                                key={opt}
                                className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium ${
                                  !active && opt === "无"
                                    ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                                    : "border-slate-200 bg-white/90 text-slate-600"
                                }`}
                              >
                                {opt}
                              </span>
                            ))}
                          </div>
                        </motion.div>
                      );
                    })}
                  </div>

                  {/* Mini Footer inside Showcase */}
                  <div className="mt-4 flex items-center justify-between rounded-xl bg-slate-50/90 px-3.5 py-2.5 text-xs">
                    <span className="text-slate-500">
                      {HERO_DEMO_CARDS[heroDemoIdx].voiceText}
                    </span>
                    <button
                      type="button"
                      onClick={() => onEnterWorkspace("consult")}
                      className="font-semibold text-sky-600 hover:text-sky-700"
                    >
                      亲自试试 →
                    </button>
                  </div>
                </div>

                {/* Floating Chip Top-Right: Recovery Score */}
                <motion.div
                  animate={{ y: [0, -6, 0] }}
                  transition={{ repeat: Infinity, duration: 4.5, ease: "easeInOut" }}
                  className="hidden sm:flex items-center gap-2.5 rounded-2xl border border-white/90 bg-white/95 px-3.5 py-2.5 shadow-lg shadow-sky-900/10 absolute -top-5 -right-4 z-20"
                >
                  <div className="h-9 w-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                    <HeartPulse className="h-5 w-5" />
                  </div>
                  <div className="leading-tight">
                    <div className="text-[11px] text-slate-400">今日恢复状态</div>
                    <div className="tabular-nums text-sm font-bold text-slate-900">
                      平稳 · 36.7℃
                    </div>
                  </div>
                </motion.div>

                {/* Floating Chip Bottom-Left: OCR Distillation */}
                <motion.div
                  animate={{ y: [0, 6, 0] }}
                  transition={{ repeat: Infinity, duration: 5.2, ease: "easeInOut" }}
                  className="hidden sm:flex items-center gap-2.5 rounded-2xl border border-white/90 bg-white/95 px-3.5 py-2.5 shadow-lg shadow-sky-900/10 absolute -bottom-5 -left-4 z-20"
                >
                  <div className="h-9 w-9 rounded-xl bg-cyan-50 text-cyan-600 flex items-center justify-center">
                    <FileSearch className="h-5 w-5" />
                  </div>
                  <div className="leading-tight">
                    <div className="text-[11px] text-slate-400">化验单异常提纯</div>
                    <div className="tabular-nums text-xs font-bold text-emerald-700">
                      54,217 字 → 409 字 (-99%)
                    </div>
                  </div>
                </motion.div>
              </div>
            </motion.div>
          </div>

          {/* SECTION 2: Metrics Ribbon */}
          <div className="mt-16 grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { value: "99.2%", label: "化验单正常项降噪提纯率", accent: "text-sky-600" },
              { value: "4 态", label: "有 / 无 / 未测 / 没注意 防脑补", accent: "text-cyan-600" },
              { value: "< 1.2s", label: "结构化分诊与流式响应延迟", accent: "text-emerald-600" },
              { value: "24/7", label: "术后红旗风险实时守卫", accent: "text-rose-500" },
            ].map((stat) => (
              <div
                key={stat.label}
                className="clinical-card px-5 py-4 flex flex-col justify-center"
              >
                <div className={`tabular-nums text-2xl sm:text-3xl font-bold ${stat.accent}`}>
                  {stat.value}
                </div>
                <div className="mt-1 text-xs sm:text-sm text-slate-500">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 3: Bento Grid Core Capabilities */}
      <section id="features" className="py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 border border-sky-200/80 px-3 py-1 text-xs font-semibold text-sky-700">
              <Sparkles className="h-3.5 w-3.5" />
              四大核心模块
            </span>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
              为真实临床随访重构的明亮交互体验
            </h2>
            <p className="mt-2.5 text-sm sm:text-base text-slate-500">
              抛弃传统医疗软件的堆砌菜单与冰冷表单，把最关键的患者动作浓缩为四个清晰轻盈的模块。
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-12 gap-5">
            {/* Bento 1 (Wide) */}
            <motion.div
              whileHover={{ y: -4 }}
              transition={{ type: "spring", stiffness: 360, damping: 28 }}
              className="md:col-span-7 clinical-card p-6 sm:p-7 flex flex-col justify-between"
            >
              <div>
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-sky-50 text-sky-600">
                  <Volume2 className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-xl font-bold text-slate-900">
                  声画联动 · 语音导读卡片高亮
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-500">
                  专为术后虚弱与中老年患者设计：点击「语音导读」，系统按顺序播报症状排查项，当前朗读卡片亮起柔和天青或珊瑚红流光，其余选项保持纯白静默，随时轻触任意答案即刻打断。
                </p>
              </div>
              <div className="mt-6 flex items-center justify-between rounded-2xl border border-sky-100 bg-sky-50/50 px-4 py-3">
                <div className="flex items-center gap-2 text-xs font-medium text-sky-800">
                  <span className="h-2.5 w-2.5 rounded-full bg-sky-500" />
                  常规项天青呼吸光
                  <span className="mx-1 text-slate-300">|</span>
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                  高危红旗珊瑚红警示光
                </div>
                <button
                  type="button"
                  onClick={() => onEnterWorkspace("consult")}
                  className="text-xs font-semibold text-sky-700 hover:underline"
                >
                  打开体验 →
                </button>
              </div>
            </motion.div>

            {/* Bento 2 */}
            <motion.div
              whileHover={{ y: -4 }}
              transition={{ type: "spring", stiffness: 360, damping: 28 }}
              className="md:col-span-5 clinical-card p-6 sm:p-7 flex flex-col justify-between"
            >
              <div>
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
                  <ShieldAlert className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-xl font-bold text-slate-900">
                  四栏医生防幻觉交接单
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-500">
                  明确隔离「患者否认」与「未测 / 线上无法查体」缺口，绝不将未回答脑补为“无异常”，守住临床安全底线。
                </p>
              </div>
              <div className="mt-5 grid grid-cols-2 gap-2 text-xs font-medium">
                <div className="rounded-xl bg-rose-50/80 px-3 py-2 text-rose-700">1. 明确阳性主诉</div>
                <div className="rounded-xl bg-emerald-50/80 px-3 py-2 text-emerald-700">2. 明确否认项</div>
                <div className="rounded-xl bg-amber-50/80 px-3 py-2 text-amber-700">3. 未测/不可查缺口</div>
                <div className="rounded-xl bg-sky-50/80 px-3 py-2 text-sky-700">4. 临床印象汇总</div>
              </div>
            </motion.div>

            {/* Bento 3 */}
            <motion.div
              whileHover={{ y: -4 }}
              transition={{ type: "spring", stiffness: 360, damping: 28 }}
              className="md:col-span-5 clinical-card p-6 sm:p-7 flex flex-col justify-between"
            >
              <div>
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-cyan-50 text-cyan-600">
                  <FileSearch className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-xl font-bold text-slate-900">
                  检验报告异常提纯视图
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-500">
                  自动过滤数十项正常化验噪音，将核心偏高/偏低指标与参考区间可视化呈现，让患者和医生 3 秒抓住重点。
                </p>
              </div>
              <div className="mt-5 rounded-2xl border border-slate-100 bg-slate-50/80 p-3.5">
                <div className="flex justify-between text-xs">
                  <span className="font-semibold text-slate-700">空腹葡萄糖 (GLU)</span>
                  <span className="tabular-nums font-bold text-rose-600">11.21 mmol/L ↑</span>
                </div>
                <div className="relative mt-2.5 h-2 rounded-full bg-slate-200">
                  <div className="absolute inset-y-0 left-[25%] right-[25%] rounded-full bg-emerald-300" />
                  <div className="absolute top-1/2 left-[90%] h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-rose-500 shadow" />
                </div>
                <div className="mt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => onEnterWorkspace("reports")}
                    className="text-xs font-semibold text-sky-700 hover:underline"
                  >
                    查看提纯示例 →
                  </button>
                </div>
              </div>
            </motion.div>

            {/* Bento 4 (Wide) */}
            <motion.div
              whileHover={{ y: -4 }}
              transition={{ type: "spring", stiffness: 360, damping: 28 }}
              className="md:col-span-7 clinical-card p-6 sm:p-7 flex flex-col justify-between"
            >
              <div>
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
                  <CalendarCheck2 className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-xl font-bold text-slate-900">
                  全周期随访计划与体征趋势闭环
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-500">
                  按出院医嘱自动排布体温监测、切口观察、按时用药与门诊复查节点。内置快捷语打卡与迷你趋势折线，每一次打卡都会实时更新患者总览与医生档案。
                </p>
              </div>
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-100 bg-emerald-50/50 px-4 py-3">
                <div className="flex items-center gap-3 text-xs text-emerald-800">
                  <span className="font-semibold">今日进度</span>
                  <div className="h-2 w-32 overflow-hidden rounded-full bg-emerald-200/70">
                    <div className="h-full w-3/4 rounded-full bg-gradient-to-r from-emerald-500 to-teal-400" />
                  </div>
                  <span className="tabular-nums font-semibold">3 / 4 已打卡</span>
                </div>
                <button
                  type="button"
                  onClick={() => onEnterWorkspace("followup")}
                  className="text-xs font-semibold text-emerald-700 hover:underline"
                >
                  进入随访日程 →
                </button>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* SECTION 4: Interactive Scenario Switcher */}
      <section id="scenarios" className="py-16 sm:py-20 bg-white/60 border-y border-slate-200/60">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-sky-600">
                Clinical Scenarios
              </span>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
                覆盖出院后全场景的随访体验
              </h2>
            </div>

            <div className="inline-flex rounded-full border border-slate-200/80 bg-white p-1 shadow-xs self-start">
              {SCENARIOS.map((item) => {
                const active = item.id === activeScenario;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveScenario(item.id)}
                    className={`relative rounded-full px-4 py-2 text-xs sm:text-sm font-medium transition-colors ${
                      active ? "text-white" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="landing-scenario-pill"
                        transition={{ type: "spring", stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-full bg-gradient-to-r from-sky-600 to-cyan-500"
                      />
                    )}
                    <span className="relative z-10">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={currentScenario.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25 }}
              className="mt-8 clinical-card p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
            >
              <div className="lg:col-span-7 space-y-4">
                <span className="inline-flex rounded-full bg-sky-50 border border-sky-200/70 px-3 py-1 text-xs font-semibold text-sky-700">
                  {currentScenario.tag}
                </span>
                <h3 className="text-2xl font-bold text-slate-900">{currentScenario.title}</h3>
                <p className="text-sm sm:text-base leading-relaxed text-slate-600">
                  {currentScenario.desc}
                </p>
                <ul className="space-y-2.5 pt-2">
                  {currentScenario.patientSteps.map((step) => (
                    <li key={step} className="flex items-start gap-2.5 text-sm text-slate-700">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-sky-500" />
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="lg:col-span-5 rounded-2xl border border-sky-100 bg-gradient-to-br from-sky-50/90 via-white to-cyan-50/70 p-6 space-y-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-sky-700">
                  <Stethoscope className="h-4 w-4" />
                  同步医生端临床价值
                </div>
                <p className="text-sm leading-relaxed text-slate-700">
                  {currentScenario.doctorValue}
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => onEnterWorkspace(currentScenario.targetTab)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-sky-200 px-4 py-2.5 text-sm font-semibold text-sky-700 shadow-xs hover:bg-sky-50 transition"
                  >
                    立即进入该模块体验
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </section>

      {/* SECTION 5: 3-Step Patient-Doctor Loop */}
      <section id="workflow" className="py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto">
            <span className="text-xs font-semibold uppercase tracking-wider text-sky-600">
              End-to-End Loop
            </span>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
              三步跑通居家随访到医生端决策
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                step: "01",
                icon: Mic,
                title: "患者 30 秒语音 / 点选上报",
                desc: "打开即见专属术后排查卡，支持大字阅读与语音同步高亮，零门槛反馈真实感受。",
              },
              {
                step: "02",
                icon: Activity,
                title: "智能红黄绿分级风险评估",
                desc: "结合阶段恢复预期实时判定风险级别：绿牌安抚复查、黄牌提示联系团队、红牌极简急诊指引。",
              },
              {
                step: "03",
                icon: ClipboardList,
                title: "医生端秒读提纯交接单",
                desc: "同步异常化验提纯与四栏防幻觉摘要，医生无需翻阅冗长聊天记录即可快速处置。",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.step} className="clinical-card p-6 relative overflow-hidden">
                  <span className="tabular-nums text-5xl font-extrabold text-sky-100 absolute top-4 right-5 select-none">
                    {item.step}
                  </span>
                  <div className="relative">
                    <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-cyan-500 text-white shadow-md shadow-sky-500/20">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="mt-4 text-lg font-bold text-slate-900">{item.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-500">{item.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 6: Clinical Safety & Bottom CTA */}
      <section id="safety" className="pb-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              {
                icon: ShieldCheck,
                title: "严守临床安全边界",
                desc: "未测项与线上无法查体项（如腹部压痛、反跳痛）永久保留在缺口栏，绝不替患者脑补正常结论。",
              },
              {
                icon: Lock,
                title: "院端解耦与私有部署友好",
                desc: "前端通过统一 apiContract 适配器隔离，平滑对接院内 Java 随访后端与私有化推理模型服务。",
              },
              {
                icon: HeartPulse,
                title: "红旗信号零干扰直达",
                desc: "当触发高危红旗主诉时，自动收敛所有次要表单，仅呈现清晰醒目的急诊行动指引。",
              },
            ].map((pillar) => {
              const Icon = pillar.icon;
              return (
                <div key={pillar.title} className="clinical-card p-6">
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-3.5 text-base font-bold text-slate-900">{pillar.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-500">{pillar.desc}</p>
                </div>
              );
            })}
          </div>

          {/* Luminous Bottom CTA Card */}
          <div className="relative overflow-hidden rounded-3xl border border-sky-200/80 bg-gradient-to-r from-sky-600 via-cyan-600 to-teal-500 px-6 py-10 sm:px-12 sm:py-12 text-white shadow-xl shadow-sky-600/20">
            <div
              aria-hidden
              className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-white/15 blur-2xl"
            />
            <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                  立即进入 VitalPulse 患者工作台
                </h2>
                <p className="mt-2 text-sm sm:text-base text-sky-50/90 max-w-xl">
                  内置完整演示数据，无需配置后端即可现场体验健康总览、AI 语音导读高亮、随访打卡与化验单异常提纯。
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => onEnterWorkspace("overview")}
                  className="inline-flex items-center gap-2 rounded-2xl bg-white px-6 py-3.5 text-sm font-bold text-sky-700 shadow-md hover:bg-sky-50 transition"
                >
                  直接进入演示工作台
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setLoginOpen(true)}
                  className="inline-flex items-center gap-2 rounded-2xl border border-white/40 bg-white/10 px-5 py-3.5 text-sm font-semibold text-white backdrop-blur-sm hover:bg-white/20 transition"
                >
                  患者账号登录
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Official Multi-Column Footer */}
      <footer className="border-t border-slate-200/80 bg-white/85">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
            <div className="md:col-span-5 space-y-3">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-xl bg-gradient-to-br from-sky-500 to-cyan-500 text-white flex items-center justify-center">
                  <Activity className="h-4 w-4" />
                </div>
                <span className="font-bold text-slate-900">VitalPulse 智康云</span>
              </div>
              <p className="text-xs sm:text-sm leading-relaxed text-slate-500 max-w-sm">
                面向术后居家康复与个人健康管理的科技明亮风 React + TypeScript 用户端界面。提供结构化随访信息梳理与预警提示，不替代临床医生面诊与正式处方。
              </p>
            </div>

            <div className="md:col-span-2 space-y-2.5 text-xs sm:text-sm">
              <div className="font-semibold text-slate-800">核心模块</div>
              <ul className="space-y-1.5 text-slate-500">
                <li>
                  <button
                    type="button"
                    onClick={() => onEnterWorkspace("overview")}
                    className="hover:text-sky-600"
                  >
                    健康总览
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onEnterWorkspace("consult")}
                    className="hover:text-sky-600"
                  >
                    AI 智诊随访
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onEnterWorkspace("chat")}
                    className="hover:text-sky-600"
                  >
                    AI 深度对话
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onEnterWorkspace("analytics")}
                    className="hover:text-sky-600"
                  >
                    ECharts 趋势图表
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onEnterWorkspace("followup")}
                    className="hover:text-sky-600"
                  >
                    随访计划打卡
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onEnterWorkspace("reports")}
                    className="hover:text-sky-600"
                  >
                    检验报告提纯
                  </button>
                </li>
              </ul>
            </div>

            <div className="md:col-span-2 space-y-2.5 text-xs sm:text-sm">
              <div className="font-semibold text-slate-800">安全与标准</div>
              <ul className="space-y-1.5 text-slate-500">
                <li>四态防脑补协议</li>
                <li>红旗急诊直达规范</li>
                <li>医生端四栏交接</li>
                <li>化验单异常降噪</li>
              </ul>
            </div>

            <div className="md:col-span-3 space-y-2.5 text-xs sm:text-sm">
              <div className="font-semibold text-slate-800">技术架构</div>
              <ul className="space-y-1.5 text-slate-500">
                <li>React 19 + TypeScript + Tailwind</li>
                <li>Framer Motion 物理弹簧动效</li>
                <li>解耦 Adapter 对接 Java / FastAPI</li>
              </ul>
            </div>
          </div>

          <div className="mt-10 pt-6 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-400">
            <span>© 2026 VitalPulse 智康云 · PersonalHealth 用户端重设计原型</span>
            <span>仅用于健康随访信息整理演示，紧急情况请立即拨打 120 或前往急诊</span>
          </div>
        </div>
      </footer>

      {/* Frosted-Glass Login Modal */}
      <AnimatePresence>
        {loginOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLoginOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              transition={{ type: "spring", stiffness: 360, damping: 28 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-3xl border border-white/90 bg-white p-6 sm:p-7 shadow-2xl"
            >
              <div className="flex items-start justify-between">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-600">
                    <Activity className="h-4 w-4" />
                    VitalPulse 智康云
                  </div>
                  <h3 className="mt-1 text-xl font-bold text-slate-900">登录患者随访空间</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setLoginOpen(false)}
                  aria-label="关闭登录弹窗"
                  className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 text-xs font-medium">
                <button
                  type="button"
                  onClick={() => setLoginMode("phone")}
                  className={`rounded-lg py-2 transition ${
                    loginMode === "phone"
                      ? "bg-white text-sky-700 shadow-xs"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  手机号验证码
                </button>
                <button
                  type="button"
                  onClick={() => setLoginMode("code")}
                  className={`rounded-lg py-2 transition ${
                    loginMode === "code"
                      ? "bg-white text-sky-700 shadow-xs"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  出院随访码进入
                </button>
              </div>

              <div className="mt-4 space-y-3">
                {loginMode === "phone" ? (
                  <>
                    <div>
                      <label className="text-xs font-medium text-slate-600">预留手机号</label>
                      <div className="mt-1 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5">
                        <Phone className="h-4 w-4 text-slate-400" />
                        <input
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          className="w-full bg-transparent text-sm text-slate-800 outline-none"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="text-xs font-medium text-slate-600">短信验证码</label>
                      <input
                        value={verifyCode}
                        onChange={(e) => setVerifyCode(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-sky-400 focus:bg-white"
                      />
                    </div>
                  </>
                ) : (
                  <div>
                    <label className="text-xs font-medium text-slate-600">
                      出院小结随访邀请码
                    </label>
                    <input
                      defaultValue="ESD-2026-8831"
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-sm font-mono text-slate-800 outline-none focus:border-sky-400 focus:bg-white"
                    />
                  </div>
                )}
              </div>

              <div className="mt-5 space-y-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setLoginOpen(false);
                    onEnterWorkspace("overview");
                  }}
                  className="w-full rounded-xl bg-gradient-to-r from-sky-600 to-cyan-500 py-3 text-sm font-semibold text-white shadow-md shadow-sky-500/20 hover:brightness-105 transition"
                >
                  登录并进入工作台
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLoginOpen(false);
                    onEnterWorkspace("overview");
                  }}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50/70 py-2.5 text-xs font-semibold text-sky-700 hover:bg-sky-50 transition"
                >
                  <UserRound className="h-3.5 w-3.5" />
                  免登一键体验演示账号（陈女士 · 胃早癌 ESD 术后）
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
