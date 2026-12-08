import React, { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  CalendarClock,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileText,
  Footprints,
  Pill,
  Sparkles,
  Utensils,
  X,
} from "lucide-react";
import type { FollowupRecord, FollowupStatus, FollowupTask } from "../services/apiContract";

interface FollowupPageProps {
  tasks: FollowupTask[];
  onCheckin: (taskId: string, note: string) => Promise<void>;
  /** 打卡记录（GET /followup/task/{taskId}/records），旧端「查看记录」入口 */
  onLoadRecords: (taskId: string) => Promise<FollowupRecord[]>;
}

type CategoryFilter = "all" | FollowupTask["category"];

/** 分类：与旧 Followup.vue 的 getTaskIcon 五类完全一致 */
const CATEGORY_META: Record<
  FollowupTask["category"],
  { label: string; icon: React.ComponentType<{ className?: string }>; badgeClass: string }
> = {
  indicator: { label: "体征监测", icon: Activity, badgeClass: "bg-sky-50 text-sky-700 border-sky-200/80" },
  medication: { label: "用药核对", icon: Pill, badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200/80" },
  appointment: { label: "门诊复查", icon: CalendarClock, badgeClass: "bg-violet-50 text-violet-700 border-violet-200/80" },
  exercise: { label: "运动康复", icon: Footprints, badgeClass: "bg-cyan-50 text-cyan-700 border-cyan-200/80" },
  diet: { label: "饮食恢复", icon: Utensils, badgeClass: "bg-amber-50 text-amber-700 border-amber-200/80" },
};

/** 状态：旧端文案 ["待开始","进行中","已完成","已逾期"]，四态一个都不能少 */
const STATUS_META: Record<FollowupStatus, { label: string; chipClass: string }> = {
  pending: { label: "待开始", chipClass: "bg-slate-100 text-slate-600" },
  in_progress: { label: "进行中", chipClass: "bg-amber-50 text-amber-700" },
  completed: { label: "已完成", chipClass: "bg-emerald-50 text-emerald-700" },
  overdue: { label: "已逾期", chipClass: "bg-rose-50 text-rose-700" },
};

const QUICK_NOTES: Record<FollowupTask["category"], string[]> = {
  indicator: ["体温 36.7℃，无发热不适", "切口干爽洁净，无红肿渗液", "今日状态平稳，精神良好"],
  medication: ["已按出院处方按时服药", "无胃部不适或药物反应"],
  appointment: ["已预约门诊号并备好出院小结", "化验单与影像胶片已整理齐全"],
  exercise: ["室内缓步 20 分钟，无头晕心慌", "今日活动量略低于目标"],
  diet: ["已按医嘱流质/半流质清淡饮食", "进食后无腹胀恶心"],
};

export const FollowupPage: React.FC<FollowupPageProps> = ({ tasks, onCheckin, onLoadRecords }) => {
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("all");
  const [activeTask, setActiveTask] = useState<FollowupTask | null>(null);
  const [noteInput, setNoteInput] = useState("");
  const [noteError, setNoteError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [recordsTask, setRecordsTask] = useState<FollowupTask | null>(null);
  const [records, setRecords] = useState<FollowupRecord[]>([]);
  const [recordsLoading, setRecordsLoading] = useState(false);

  const stats = useMemo(() => {
    const count = (s: FollowupStatus) => tasks.filter((t) => t.status === s).length;
    return {
      total: tasks.length,
      pending: count("pending"),
      inProgress: count("in_progress"),
      completed: count("completed"),
      overdue: count("overdue"),
    };
  }, [tasks]);

  /** 旧端按 taskType 过滤，不是按状态过滤 */
  const filteredTasks = useMemo(() => {
    if (categoryFilter === "all") return tasks;
    return tasks.filter((t) => t.category === categoryFilter);
  }, [tasks, categoryFilter]);

  const openCheckinModal = (task: FollowupTask) => {
    setActiveTask(task);
    setNoteInput("");
    setNoteError(null);
  };

  const handleSubmit = async () => {
    if (!activeTask || submitting) return;
    const finalNote = noteInput.trim();
    // 旧端语义：内容必填，空内容直接提示，不入库
    if (!finalNote) {
      setNoteError("请输入打卡内容");
      return;
    }
    setSubmitting(true);
    try {
      await onCheckin(activeTask.id, finalNote);
      setActiveTask(null);
      setNoteInput("");
      setNoteError(null);
    } catch {
      setNoteError("打卡失败，请稍后再试");
    } finally {
      setSubmitting(false);
    }
  };

  const openRecords = async (task: FollowupTask) => {
    setRecordsTask(task);
    setRecords([]);
    setRecordsLoading(true);
    try {
      setRecords(await onLoadRecords(task.id));
    } catch {
      setRecords([]);
    } finally {
      setRecordsLoading(false);
    }
  };

  const categoryFilters: Array<{ id: CategoryFilter; label: string; count: number }> = [
    { id: "all", label: "全部", count: tasks.length },
    ...(Object.keys(CATEGORY_META) as Array<FollowupTask["category"]>).map((id) => ({
      id: id as CategoryFilter,
      label: CATEGORY_META[id].label,
      count: tasks.filter((t) => t.category === id).length,
    })),
  ];

  /** 旧端规则：只有 status < 2（待开始 / 进行中）才允许打卡 */
  const canCheckin = (task: FollowupTask) =>
    task.rawStatus === null
      ? task.status === "pending" || task.status === "in_progress"
      : task.rawStatus < 2;

  return (
    <div className="space-y-6">
      {/* 顶部统计：四态分别计数，与旧端 stats 一致 */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="clinical-card relative overflow-hidden p-6 sm:p-7"
      >
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-sky-200/80 bg-sky-50/80 px-3 py-1 text-xs font-medium text-sky-700">
              <ClipboardCheck className="h-3.5 w-3.5" />
              随访计划
            </div>
            <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-slate-900">
              康复随访与每日打卡
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              任务与状态均来自随访服务，打卡内容会同步到您的随访档案。
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: "待开始", value: stats.pending, cls: "text-slate-700" },
              { label: "进行中", value: stats.inProgress, cls: "text-amber-600" },
              { label: "已完成", value: stats.completed, cls: "text-emerald-600" },
              { label: "已逾期", value: stats.overdue, cls: "text-rose-600" },
            ].map((s) => (
              <div
                key={s.label}
                className="rounded-2xl border border-slate-100 bg-slate-50/80 px-4 py-3 text-center"
              >
                <div className="text-xs font-medium text-slate-500">{s.label}</div>
                <div className={`tabular-nums mt-0.5 text-2xl font-bold ${s.cls}`}>{s.value}</div>
              </div>
            ))}
          </div>
        </div>
      </motion.section>

      {/* 分类筛选（旧端按 taskType 过滤） */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap rounded-full border border-slate-200/80 bg-white/90 p-1 shadow-sm">
          {categoryFilters.map((item) => {
            const active = categoryFilter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setCategoryFilter(item.id)}
                className={`relative rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                  active ? "text-white" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="followup-filter-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-gradient-to-r from-sky-600 to-cyan-500 shadow-sm"
                  />
                )}
                <span className="relative z-10 flex items-center gap-1.5">
                  {item.label}
                  <span
                    className={`tabular-nums rounded-full px-1.5 py-0.2 text-[11px] ${
                      active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {item.count}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 任务卡 */}
      <div className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-2">
        <AnimatePresence mode="popLayout">
          {filteredTasks.map((task, idx) => {
            const meta = CATEGORY_META[task.category];
            const Icon = meta.icon;
            const statusMeta = STATUS_META[task.status];
            const isDone = task.status === "completed";

            return (
              <motion.article
                key={task.id}
                layout
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.25, delay: idx * 0.04 }}
                className={`clinical-card flex h-full flex-col justify-between p-5 transition-all ${
                  isDone ? "border-emerald-200/70 bg-white/85" : "hover:border-sky-300/80 hover:shadow-md"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${meta.badgeClass}`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        {meta.label}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                        {isDone ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : (
                          <Clock className="h-3.5 w-3.5" />
                        )}
                        截止 {task.dueLabel}
                      </span>
                    </div>

                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusMeta.chipClass}`}
                    >
                      {statusMeta.label}
                    </span>
                  </div>

                  <h2 className="mt-3 text-base font-semibold text-slate-900">{task.title}</h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-500">{task.description}</p>
                  {task.doctorName && (
                    <p className="mt-1 text-xs text-slate-400">医生：{task.doctorName}</p>
                  )}

                  {isDone && task.completedNote && (
                    <div className="mt-3.5 flex items-start gap-2 rounded-xl border border-emerald-100 bg-emerald-50/60 px-3.5 py-2.5 text-xs text-emerald-800">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      <span>打卡记录：{task.completedNote}</span>
                    </div>
                  )}
                </div>

                <div className="mt-5 flex items-center justify-end gap-2 border-t border-slate-100 pt-3.5">
                  <button
                    type="button"
                    onClick={() => void openRecords(task)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-600 transition hover:border-sky-200 hover:text-sky-700"
                  >
                    <FileText className="h-4 w-4" />
                    查看记录
                  </button>
                  {canCheckin(task) && (
                    <button
                      type="button"
                      onClick={() => openCheckinModal(task)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-600 to-cyan-500 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:brightness-105 active:scale-[0.98]"
                    >
                      <ClipboardCheck className="h-4 w-4" />
                      打卡
                    </button>
                  )}
                  {task.status === "overdue" && (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-rose-600">
                      已逾期，请联系医生
                    </span>
                  )}
                </div>
              </motion.article>
            );
          })}
        </AnimatePresence>
      </div>

      {filteredTasks.length === 0 && (
        <div className="clinical-card p-10 text-center text-sm text-slate-500">
          当前分类下没有随访任务。
        </div>
      )}

      {/* 打卡弹窗 */}
      <AnimatePresence>
        {activeTask && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 p-4 backdrop-blur-sm"
            onClick={() => !submitting && setActiveTask(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              transition={{ type: "spring", stiffness: 360, damping: 28 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg rounded-3xl border border-white/80 bg-white p-6 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-sky-600">
                    随访打卡
                  </span>
                  <h3 className="mt-1 text-lg font-bold text-slate-900">{activeTask.title}</h3>
                  <p className="mt-1 text-xs text-slate-500">{activeTask.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTask(null)}
                  className="rounded-full p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                  aria-label="关闭弹窗"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="mt-5">
                <div className="text-xs font-medium text-slate-500">快捷填入常用记录</div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {(QUICK_NOTES[activeTask.category] ?? []).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setNoteInput(preset);
                        setNoteError(null);
                      }}
                      className={`rounded-full border px-3 py-1 text-xs transition ${
                        noteInput === preset
                          ? "border-sky-400 bg-sky-50 font-medium text-sky-700"
                          : "border-slate-200 bg-white text-slate-600 hover:border-sky-200 hover:text-sky-700"
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-4">
                <label htmlFor="checkin-note" className="block text-xs font-medium text-slate-600">
                  今日观察与记录（必填）
                </label>
                <textarea
                  id="checkin-note"
                  rows={3}
                  value={noteInput}
                  onChange={(e) => {
                    setNoteInput(e.target.value);
                    if (noteError) setNoteError(null);
                  }}
                  placeholder="例如：体温 36.7℃，无腹痛发热，切口敷料干爽..."
                  className="mt-1.5 w-full rounded-2xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-800 outline-none transition focus:border-sky-400 focus:bg-white focus:ring-2 focus:ring-sky-100"
                />
                {noteError && <p className="mt-1.5 text-xs text-rose-600">{noteError}</p>}
              </div>

              <div className="mt-6 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setActiveTask(null)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
                >
                  取消
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleSubmit()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-600 to-cyan-500 px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:brightness-105 disabled:opacity-60"
                >
                  <Check className="h-4 w-4" />
                  {submitting ? "提交中..." : "确认完成打卡"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 打卡记录弹窗（旧端「查看记录」） */}
      <AnimatePresence>
        {recordsTask && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 p-4 backdrop-blur-sm"
            onClick={() => setRecordsTask(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg rounded-3xl border border-white/80 bg-white p-6 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-sky-600">
                    打卡记录
                  </span>
                  <h3 className="mt-1 text-lg font-bold text-slate-900">{recordsTask.title}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setRecordsTask(null)}
                  className="rounded-full p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                  aria-label="关闭弹窗"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="mt-5 space-y-3">
                {recordsLoading && <p className="text-sm text-slate-500">加载中…</p>}
                {!recordsLoading && records.length === 0 && (
                  <p className="text-sm text-slate-500">该任务还没有打卡记录。</p>
                )}
                {!recordsLoading &&
                  records.map((r) => (
                    <div
                      key={r.id}
                      className="rounded-2xl border border-slate-100 bg-slate-50/70 px-4 py-3"
                    >
                      <div className="flex items-center justify-between text-xs text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <Sparkles className="h-3.5 w-3.5" />
                          记录 #{r.id}
                        </span>
                        <span>{r.createTime ?? ""}</span>
                      </div>
                      <p className="mt-1.5 text-sm text-slate-700">{r.content}</p>
                    </div>
                  ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
