import React, { useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  Download,
  FileSearch,
  FileText,
  Sparkles,
  UploadCloud,
} from "lucide-react";
import type { LabReport, PdfParseResult } from "../services/apiContract";

interface ReportsPageProps {
  reports: LabReport[];
  /** 真实上传解析：POST /pdf/parse（后端仅接受 PDF） */
  onParsePdf: (file: File) => Promise<PdfParseResult>;
  /** 健康档案 PDF 下载地址（GET /report/health-pdf） */
  pdfUrl: string;
}

const PARSED_FIELDS: Array<{ key: keyof PdfParseResult; label: string; unit?: string }> = [
  { key: "systolic", label: "收缩压", unit: "mmHg" },
  { key: "diastolic", label: "舒张压", unit: "mmHg" },
  { key: "bloodGlucose", label: "血糖", unit: "mmol/L" },
  { key: "heartRate", label: "心率", unit: "次/分" },
  { key: "weight", label: "体重", unit: "kg" },
  { key: "height", label: "身高", unit: "cm" },
  { key: "bmi", label: "BMI" },
];

export const ReportsPage: React.FC<ReportsPageProps> = ({ reports, onParsePdf, pdfUrl }) => {
  const [selectedId, setSelectedId] = useState<string>(reports[0]?.id ?? "");
  const [showNormal, setShowNormal] = useState(false);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [parsed, setParsed] = useState<PdfParseResult | null>(null);
  const [parsing, setParsing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeReport = reports.find((r) => r.id === selectedId) ?? reports[0];

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setParsing(true);
    setUploadNotice(null);
    try {
      const result = await onParsePdf(file);
      setParsed(result);
      setUploadNotice(`已解析「${file.name}」`);
    } catch (err) {
      setParsed(null);
      setUploadNotice((err as Error).message || "解析失败，请确认文件是有效的 PDF");
    } finally {
      setParsing(false);
    }
  };

  const uploadPanel = (
    <section className="clinical-card p-6 sm:p-8">
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={(e) => {
          void handleFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <div className="flex flex-col gap-3 sm:flex-row">
        <button
          type="button"
          disabled={parsing}
          onClick={() => fileInputRef.current?.click()}
          className="flex flex-1 flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-sky-200 bg-sky-50/40 px-6 py-10 text-center transition hover:border-sky-400 hover:bg-sky-50/70 disabled:opacity-60"
        >
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-sky-600 shadow-sm">
            <UploadCloud className="h-7 w-7" />
          </span>
          <span className="text-base font-semibold text-slate-800">
            {parsing ? "正在解析…" : "点击上传 PDF 化验单"}
          </span>
          <span className="text-xs text-slate-500">
            后端仅支持 PDF（≤50MB、≤100 页），解析结果见下方
          </span>
        </button>

        <button
          type="button"
          onClick={() => window.open(pdfUrl, "_blank")}
          className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-6 py-8 text-sm font-medium text-slate-700 transition hover:border-sky-300 hover:text-sky-700 sm:w-52"
        >
          <Download className="h-5 w-5" />
          下载健康档案 PDF
        </button>
      </div>

      {uploadNotice && (
        <p className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-xs text-emerald-700">
          {uploadNotice}
        </p>
      )}

      {parsed && (
        <div className="mt-5 space-y-3">
          <div className="text-xs font-medium text-slate-500">解析结果</div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {PARSED_FIELDS.filter((f) => parsed[f.key]).map((f) => (
              <div key={String(f.key)} className="rounded-2xl border border-slate-100 bg-slate-50/70 px-4 py-3">
                <div className="text-xs text-slate-500">{f.label}</div>
                <div className="tabular-nums mt-0.5 text-lg font-semibold text-slate-900">
                  {String(parsed[f.key])}
                  {f.unit && <span className="ml-1 text-xs font-normal text-slate-500">{f.unit}</span>}
                </div>
              </div>
            ))}
          </div>
          {parsed.rawText && (
            <details className="rounded-2xl border border-slate-100 bg-slate-50/60 px-4 py-3 text-xs text-slate-600">
              <summary className="cursor-pointer font-medium text-slate-700">查看 PDF 原文</summary>
              <pre className="mt-2 max-h-60 overflow-auto whitespace-pre-wrap text-[11px] leading-relaxed">
                {parsed.rawText}
              </pre>
            </details>
          )}
        </div>
      )}
    </section>
  );

  /* 无数据时不能只渲染一行灰字：
     页面标题、上传入口、空态引导都必须保留，否则看起来像"页面坏了"。 */
  if (!activeReport) {
    return (
      <div className="space-y-6">
        {/* 页面标题 */}
        <header>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-200/80 bg-cyan-50/80 px-3 py-1 text-xs font-medium text-cyan-800">
            <FileSearch className="h-3.5 w-3.5" />
            化验单 / 影像摘要提纯
          </span>
          <h1 className="mt-3 text-[26px] font-bold tracking-tight text-slate-900 sm:text-[30px]">
            检验报告
          </h1>
          <p className="mt-2 text-[15px] leading-relaxed text-slate-500">
            上传化验单或影像报告，系统会自动剔除正常项，只高亮需要关注的异常指标。
          </p>
        </header>

        {/* 上传区：真实调用 POST /pdf/parse */}
        {uploadPanel}

        {/* 空态说明：三栏要点，避免下方大面积空白 */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[
            {
              title: "自动提炼",
              desc: "五万字的化验单，浓缩成几百字的重点，正常项自动折叠。",
            },
            {
              title: "参考区间可视化",
              desc: "偏高偏低一眼可见，不用对着数字反复比对参考值。",
            },
            {
              title: "复诊可直接展示",
              desc: "结构化的异常摘要，门诊沟通时省去大量口头解释。",
            },
          ].map((item) => (
            <div key={item.title} className="clinical-card p-5">
              <h2 className="text-sm font-semibold text-slate-900">{item.title}</h2>
              <p className="mt-1.5 text-[13px] leading-relaxed text-slate-500">{item.desc}</p>
            </div>
          ))}
        </section>
      </div>
    );
  }

  const compressionPct = Math.max(
    0,
    Math.round((1 - activeReport.distilledChars / Math.max(1, activeReport.rawChars)) * 100)
  );

  return (
    <div className="space-y-6">
      {/* Header & Upload Dropzone */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="clinical-card relative overflow-hidden p-6 sm:p-7"
      >
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-cyan-200/80 bg-cyan-50/80 px-3 py-1 text-xs font-medium text-cyan-800">
              <FileSearch className="h-3.5 w-3.5" />
              化验单 / 影像摘要提纯视图 · 仅聚焦异常项
            </div>
            <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-slate-900">
              检查报告智能解读
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              自动过滤数十项正常化验噪音，将核心偏高/偏低指标与参考区间可视化呈现，复诊一目了然。
            </p>
          </div>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="group flex items-center gap-3 rounded-2xl border border-dashed border-sky-300 bg-sky-50/60 px-5 py-3.5 text-left transition hover:border-sky-500 hover:bg-sky-50"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-sky-600 shadow-sm transition group-hover:scale-105">
              <UploadCloud className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-semibold text-slate-800">上传新化验单 PDF</div>
              <div className="text-xs text-slate-500">上传后立即调用解析接口</div>
            </div>
          </button>
        </div>

        <AnimatePresence>
          {uploadNotice && (
            <motion.div
              initial={{ opacity: 0, height: 0, marginTop: 0 }}
              animate={{ opacity: 1, height: "auto", marginTop: 16 }}
              exit={{ opacity: 0, height: 0, marginTop: 0 }}
              className="overflow-hidden"
            >
              <div className="flex items-center gap-2 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-xs font-medium text-sky-800">
                <Sparkles className="h-4 w-4 shrink-0 text-sky-600" />
                {uploadNotice}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.section>

      {/* Report Selector Tabs */}
      <div className="flex flex-wrap gap-3">
        {reports.map((rep) => {
          const active = rep.id === activeReport.id;
          return (
            <button
              key={rep.id}
              type="button"
              onClick={() => {
                setSelectedId(rep.id);
                setShowNormal(false);
              }}
              className={`relative flex items-center gap-3 rounded-2xl border px-4 py-3 text-left transition-all ${
                active
                  ? "border-sky-400 bg-white shadow-glowCyan"
                  : "border-slate-200/80 bg-white/80 hover:border-sky-200 hover:bg-white"
              }`}
            >
              <div
                className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                  active
                    ? "bg-gradient-to-br from-sky-500 to-cyan-500 text-white"
                    : "bg-slate-100 text-slate-500"
                }`}
              >
                <FileText className="h-4 w-4" />
              </div>
              <div>
                <div className="text-sm font-semibold text-slate-900">{rep.title}</div>
                <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500">
                  <span>{rep.reportDate}</span>
                  <span>·</span>
                  <span className="text-rose-600 font-medium">{rep.abnormalItems.length} 项重点异常</span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Report Detail */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeReport.id}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.25 }}
          className="space-y-5"
        >
          {/* Distillation Summary Card */}
          <div className="clinical-card p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-sky-700">
                    {activeReport.reportType}
                  </span>
                  <span className="text-xs text-slate-400">{activeReport.hospital}</span>
                </div>
                <h2 className="mt-2 text-lg font-bold text-slate-900">{activeReport.title}</h2>
              </div>

              <div className="flex items-center gap-2 rounded-2xl border border-emerald-200/80 bg-emerald-50/70 px-3.5 py-2 text-xs">
                <Sparkles className="h-4 w-4 text-emerald-600" />
                <div>
                  <div className="font-semibold text-emerald-800">
                    智能降噪提纯 -{compressionPct}%
                  </div>
                  <div className="tabular-nums text-[11px] text-emerald-700/80">
                    原始 {activeReport.rawChars.toLocaleString()} 字 → 精华 {activeReport.distilledChars} 字
                  </div>
                </div>
              </div>
            </div>

            <p className="mt-3.5 rounded-2xl border border-slate-100 bg-slate-50/80 px-4 py-3 text-sm leading-relaxed text-slate-700">
              {activeReport.summary}
            </p>
          </div>

          {/* Abnormal Items Grid */}
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-800">
                重点关注异常项（{activeReport.abnormalItems.length} 项）
              </h3>
              <span className="text-xs text-slate-400">仅供患者清晰阅读，临床决策以主治医生为准</span>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {activeReport.abnormalItems.map((item) => {
                const isUp = item.direction === "up";
                return (
                  <div
                    key={item.name}
                    className="clinical-card flex flex-col justify-between p-5"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h4 className="text-sm font-semibold text-slate-900">{item.name}</h4>
                          <div className="mt-0.5 text-xs text-slate-400">
                            参考区间：{item.referenceRange}
                          </div>
                        </div>

                        <div className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <span
                              className={`tabular-nums text-xl font-bold ${
                                isUp ? "text-rose-600" : "text-amber-600"
                              }`}
                            >
                              {item.value}
                            </span>
                            <span className="text-xs text-slate-500">{item.unit}</span>
                          </div>
                          <span
                            className={`mt-0.5 inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              isUp
                                ? "bg-rose-50 text-rose-600"
                                : "bg-amber-50 text-amber-700"
                            }`}
                          >
                            {isUp ? (
                              <ArrowUpRight className="h-3 w-3" />
                            ) : (
                              <ArrowDownRight className="h-3 w-3" />
                            )}
                            {isUp ? "偏高 / 新增异常" : "偏低"}
                          </span>
                        </div>
                      </div>

                      {/* Visual Reference Range Bar */}
                      <div className="mt-4">
                        <div className="relative h-2 w-full rounded-full bg-slate-100">
                          {/* Safe middle zone 25% - 75% */}
                          <div className="absolute inset-y-0 left-[25%] right-[25%] rounded-full bg-emerald-200/80" />
                          {/* Indicator dot */}
                          <motion.div
                            initial={{ left: "50%" }}
                            animate={{ left: `${Math.min(96, Math.max(4, item.positionPercent))}%` }}
                            transition={{ type: "spring", stiffness: 260, damping: 24 }}
                            className={`absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow ${
                              isUp ? "bg-rose-500" : "bg-amber-500"
                            }`}
                          />
                        </div>
                        <div className="mt-1 flex justify-between text-[10px] text-slate-400">
                          <span>偏低区</span>
                          <span className="text-emerald-600">参考正常区间</span>
                          <span>偏高区</span>
                        </div>
                      </div>
                    </div>

                    <p className="mt-4 rounded-xl bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-600">
                      {item.note}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Collapsible Normal Items Drawer */}
          <div className="clinical-card overflow-hidden">
            <button
              type="button"
              onClick={() => setShowNormal((prev) => !prev)}
              className="flex w-full items-center justify-between px-6 py-4 text-left transition hover:bg-slate-50/70"
            >
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                <span className="text-sm font-semibold text-slate-800">
                  查看已归档的正常参考项（{activeReport.normalItems.length} 项）
                </span>
              </div>
              <motion.span
                animate={{ rotate: showNormal ? 180 : 0 }}
                transition={{ duration: 0.2 }}
                className="text-slate-400"
              >
                <ChevronDown className="h-4 w-4" />
              </motion.span>
            </button>

            <AnimatePresence initial={false}>
              {showNormal && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.24 }}
                  className="overflow-hidden border-t border-slate-100"
                >
                  <div className="grid grid-cols-1 gap-2.5 p-5 sm:grid-cols-2 lg:grid-cols-3">
                    {activeReport.normalItems.map((n) => (
                      <div
                        key={n.name}
                        className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/60 px-3.5 py-2.5"
                      >
                        <span className="text-xs font-medium text-slate-600">{n.name}</span>
                        <span className="tabular-nums text-xs font-semibold text-slate-800">
                          {n.value} {n.unit}
                        </span>
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
};
