import React from "react";
import { motion } from "framer-motion";
import {
  ArrowUpRight,
  CalendarCheck2,
  CheckCircle2,
  FileWarning,
  HeartPulse,
  Mic,
  ShieldAlert,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import type {
  FollowupTask,
  LabReport,
  NavTab,
  VitalMetric,
} from "../services/apiContract";

interface OverviewPageProps {
  vitals: VitalMetric[];
  tasks: FollowupTask[];
  reports: LabReport[];
  /** 真实登录用户昵称（GET /user/info），不再写死示例人物 */
  patientName: string;
  onNavigate: (tab: NavTab) => void;
}

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.06 },
  },
};

const cardVariants = {
  hidden: { opacity: 0, y: 14 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { type: "spring" as const, stiffness: 360, damping: 28 },
  },
};

const MiniSparkline: React.FC<{ values: number[]; color: string }> = ({
  values,
  color,
}) => {
  const max = Math.max(...values);
  const min = Math.min(...values);
  const span = max - min || 1;
  const pts = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * 100;
      const y = 26 - ((v - min) / span) * 20;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <svg viewBox="0 0 100 30" className="w-24 h-8 overflow-visible">
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts}
      />
    </svg>
  );
};

export const OverviewPage: React.FC<OverviewPageProps> = ({
  vitals,
  tasks,
  reports,
  patientName,
  onNavigate,
}) => {
  const completedCount = tasks.filter((t) => t.status === "completed").length;
  const progressPct = tasks.length
    ? Math.round((completedCount / tasks.length) * 100)
    : 0;
  const primaryReport = reports[0];
  const hour = new Date().getHours();
  const greeting = hour < 11 ? "早上好" : hour < 14 ? "中午好" : hour < 18 ? "下午好" : "晚上好";

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-6"
    >
      {/* Hero Banner */}
      <motion.section
        variants={cardVariants}
        className="relative overflow-hidden rounded-3xl bg-white border border-sky-100/90 shadow-soft p-6 sm:p-8"
      >
        <div
          aria-hidden
          className="pointer-events-none absolute -top-20 -right-16 h-64 w-64 rounded-full bg-gradient-to-br from-sky-200/45 via-cyan-200/35 to-transparent blur-2xl"
        />
        <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full bg-sky-50 border border-sky-200/70 px-3 py-1 text-xs font-medium text-sky-700">
              <Sparkles className="h-3.5 w-3.5" />
              <span>健康总览</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              {greeting}，{patientName || "您好"}。今天身体感觉怎么样？
            </h1>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              下面是您近 7 天的体征记录与今日随访任务。点击下方入口可进入 AI 智诊逐项确认症状。
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <motion.button
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => onNavigate("consult")}
                className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-sky-600 to-cyan-500 px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-sky-500/25 hover:brightness-105 transition"
              >
                <Mic className="h-4 w-4" />
                <span>进入 AI 语音卡片随访</span>
                <ArrowUpRight className="h-4 w-4" />
              </motion.button>
              <motion.button
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => onNavigate("reports")}
                className="inline-flex items-center gap-2 rounded-full bg-white border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:border-sky-300 hover:text-sky-700 transition"
              >
                <span>查看最新提纯化验单</span>
              </motion.button>
            </div>
          </div>

          {/* Recovery Progress Ring */}
          <div className="flex items-center gap-5 rounded-2xl bg-slate-50/90 border border-slate-200/60 p-4 sm:p-5 self-start lg:self-center">
            <div className="relative h-20 w-20 flex items-center justify-center">
              <svg className="h-20 w-20 -rotate-90" viewBox="0 0 80 80">
                <circle
                  cx="40"
                  cy="40"
                  r="33"
                  fill="none"
                  stroke="#E2E8F0"
                  strokeWidth="7"
                />
                <motion.circle
                  cx="40"
                  cy="40"
                  r="33"
                  fill="none"
                  stroke="url(#ringGrad)"
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={207.3}
                  initial={{ strokeDashoffset: 207.3 }}
                  animate={{
                    strokeDashoffset: 207.3 - (207.3 * progressPct) / 100,
                  }}
                  transition={{ duration: 0.9, ease: "easeOut" }}
                />
                <defs>
                  <linearGradient id="ringGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#0284C7" />
                    <stop offset="100%" stopColor="#06B6D4" />
                  </linearGradient>
                </defs>
              </svg>
              <div className="absolute text-center">
                <div className="text-lg font-bold text-slate-900 tabular-nums">
                  {progressPct}%
                </div>
              </div>
            </div>
            <div>
              <div className="text-xs font-medium text-slate-500">今日随访完成度</div>
              <div className="text-base font-semibold text-slate-900 mt-0.5 tabular-nums">
                {completedCount} / {tasks.length} 项已打卡
              </div>
              <button
                onClick={() => onNavigate("followup")}
                className="mt-1.5 text-xs font-medium text-sky-600 hover:text-sky-700 inline-flex items-center gap-0.5"
              >
                去完成剩余项 <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </motion.section>

      {/* Vitals Grid */}
      {vitals.length === 0 ? (
        <section className="clinical-card rounded-2xl px-6 py-8 text-center">
          <p className="text-sm font-medium text-slate-700">今天还没有体征记录</p>
          <p className="mt-1 text-xs text-slate-400">
            记录体温、心率、血糖后，这里会自动生成趋势
          </p>
          <button
            type="button"
            onClick={() => onNavigate("followup")}
            className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-sky-600 px-4 py-2 text-xs font-medium text-white transition hover:bg-sky-700"
          >
            去记录
          </button>
        </section>
      ) : (
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {vitals.map((metric) => {
          const isAttention = metric.status === "attention";
          const accent = isAttention ? "#F59E0B" : "#06B6D4";
          return (
            <motion.div
              key={metric.id}
              variants={cardVariants}
              whileHover={{ y: -3 }}
              className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200/70 bg-white p-5 shadow-sm transition-shadow hover:shadow-lg hover:shadow-sky-500/10"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">
                  {metric.label}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                    isAttention
                      ? "bg-amber-50 text-amber-700 border border-amber-200/70"
                      : "bg-emerald-50 text-emerald-700 border border-emerald-200/70"
                  }`}
                >
                  <TrendingUp className="h-3 w-3" />
                  {metric.delta}
                </span>
              </div>
              <div className="flex items-end justify-between gap-2">
                <div className="flex items-baseline gap-1">
                  <span className="text-2xl font-bold text-slate-900 tabular-nums">
                    {metric.value}
                  </span>
                  <span className="text-xs text-slate-400">{metric.unit}</span>
                </div>
                <MiniSparkline values={metric.sparkline} color={accent} />
              </div>
              <div className="text-[11px] text-slate-400">{metric.updatedAt}</div>
            </motion.div>
          );
        })}
      </section>
      )}

      {/* Bottom 2-Column Split: Follow-up Tasks + Distilled Lab Preview */}
      <section className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
        {/* Tasks Preview */}
        <motion.div
          variants={cardVariants}
          className="lg:col-span-7 clinical-card rounded-2xl p-6 space-y-4 flex flex-col"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center">
                <CalendarCheck2 className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900">近期随访日程</h2>
                <p className="text-xs text-slate-500">按出院医嘱自动同步的打卡节点</p>
              </div>
            </div>
            <button
              onClick={() => onNavigate("followup")}
              className="text-xs font-medium text-sky-600 hover:text-sky-700"
            >
              全部计划 →
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {tasks.slice(0, 3).map((task) => (
              <div
                key={task.id}
                className="py-3.5 first:pt-1 last:pb-1 flex items-start justify-between gap-4"
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`mt-0.5 h-5 w-5 rounded-full flex items-center justify-center ${
                      task.status === "completed"
                        ? "bg-emerald-100 text-emerald-600"
                        : "bg-sky-50 border border-sky-200 text-sky-500"
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  </div>
                  <div>
                    <div
                      className={`text-sm font-medium ${
                        task.status === "completed"
                          ? "line-through text-slate-400"
                          : "text-slate-800"
                      }`}
                    >
                      {task.title}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">{task.description}</p>
                  </div>
                </div>
                <span className="shrink-0 rounded-full bg-slate-50 border border-slate-200/70 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                  {task.dueLabel}
                </span>
              </div>
            ))}
          </div>
        </motion.div>

        {/* Abnormal Lab Preview */}
        <motion.div
          variants={cardVariants}
          className="lg:col-span-5 clinical-card rounded-2xl p-6 flex flex-col justify-between gap-4"
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                  <FileWarning className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    检验异常速览
                  </h2>
                  <p className="text-xs text-slate-500">
                    {primaryReport ? `${primaryReport.title} · ${primaryReport.reportDate}` : ""}
                  </p>
                </div>
              </div>
              <button
                onClick={() => onNavigate("reports")}
                className="text-xs font-medium text-sky-600 hover:text-sky-700"
              >
                详情 →
              </button>
            </div>

            {!primaryReport && (
              <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-xl bg-slate-50/70 px-4 py-12 text-center">
                <p className="text-sm font-medium text-slate-600">还没有检验报告</p>
                <p className="text-xs text-slate-400">
                  上传化验单后，系统会自动提炼需要关注的指标
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate("reports")}
                  className="mt-2 rounded-full border border-sky-200 bg-white px-4 py-1.5 text-xs font-medium text-sky-700 transition hover:bg-sky-50"
                >
                  去上传
                </button>
              </div>
            )}

            {primaryReport && (
              <div className="space-y-2.5">
                {primaryReport.abnormalItems.slice(0, 3).map((item) => (
                  <div
                    key={item.name}
                    className="rounded-xl bg-slate-50/90 border border-slate-200/60 px-3.5 py-2.5 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-xs font-semibold text-slate-800">
                        {item.name}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        参考 {item.referenceRange}
                      </div>
                    </div>
                    <div className="text-right">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums ${
                          item.direction === "up"
                            ? "bg-rose-50 text-rose-600 border border-rose-200/70"
                            : "bg-sky-50 text-sky-700 border border-sky-200/70"
                        }`}
                      >
                        {item.value} {item.unit} {item.direction === "up" ? "↑" : "↓"}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {primaryReport && (
            <div className="rounded-xl bg-sky-50/70 border border-sky-100 px-3.5 py-2.5 text-xs text-sky-800">
              {primaryReport.summary}
            </div>
          )}
        </motion.div>
      </section>

      {/* Quick Actions：填充底部空间，同时提供高频入口 */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { key: "consult", label: "AI 智诊", desc: "30 秒完成一次症状排查", icon: ShieldAlert },
          { key: "followup", label: "今日打卡", desc: "记录体温与用药情况", icon: CalendarCheck2 },
          { key: "reports", label: "上传报告", desc: "化验单自动提炼重点", icon: FileWarning },
          { key: "analytics", label: "查看趋势", desc: "体征变化一目了然", icon: HeartPulse },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <motion.button
              key={item.key}
              type="button"
              variants={cardVariants}
              whileHover={{ y: -3 }}
              onClick={() => onNavigate(item.key as NavTab)}
              className="group flex items-start gap-3 rounded-2xl border border-slate-200/70 bg-white p-5 text-left shadow-sm transition-shadow hover:shadow-lg hover:shadow-sky-500/10"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600 transition-colors group-hover:bg-sky-100">
                <Icon className="h-5 w-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-slate-900">{item.label}</span>
                <span className="mt-0.5 block text-xs text-slate-500">{item.desc}</span>
              </span>
            </motion.button>
          );
        })}
      </section>
    </motion.div>
  );
};
