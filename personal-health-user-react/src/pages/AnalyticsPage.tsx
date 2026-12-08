import React, { useMemo, useState } from "react";
import { motion } from "framer-motion";
import * as echarts from "echarts";
import type { EChartsOption } from "echarts";
import {
  Activity,
  ArrowRight,
  BarChart3,
  Footprints,
  PieChart,
  Sparkles,
  Thermometer,
  TrendingDown,
} from "lucide-react";
import type {
  AnalyticsRange,
  AnalyticsRangeSnapshot,
  NavTab,
} from "../services/apiContract";
import { EChartCard } from "../components/EChartCard";

interface AnalyticsPageProps {
  analytics: Record<AnalyticsRange, AnalyticsRangeSnapshot>;
  onNavigate: (tab: NavTab) => void;
}

const RANGES: Array<{ id: AnalyticsRange; label: string }> = [
  { id: "7d", label: "近 7 天" },
  { id: "14d", label: "近 14 天" },
  { id: "30d", label: "近 30 天" },
];

export const AnalyticsPage: React.FC<AnalyticsPageProps> = ({
  analytics,
  onNavigate,
}) => {
  const [range, setRange] = useState<AnalyticsRange>("7d");
  const current = analytics[range] ?? analytics["7d"];

  // 1. Dual-axis Smooth Area Line Chart (Temperature + Glucose)
  const lineOption = useMemo<EChartsOption>(() => {
    return {
      animationDuration: 750,
      animationEasing: "cubicOut",
      tooltip: {
        trigger: "axis",
        backgroundColor: "rgba(255, 255, 255, 0.96)",
        borderColor: "#E2E8F0",
        borderWidth: 1,
        padding: [10, 14],
        textStyle: { color: "#0F172A", fontSize: 12 },
        axisPointer: {
          type: "line",
          lineStyle: { color: "#38BDF8", width: 1.5, type: "dashed" },
        },
      },
      legend: {
        top: 0,
        left: "center",
        icon: "roundRect",
        itemWidth: 12,
        itemHeight: 8,
        itemGap: 20,
        textStyle: { color: "#475569", fontSize: 12 },
      },
      grid: {
        top: 56,
        left: 16,
        right: 16,
        bottom: 12,
        containLabel: true,
      },
      xAxis: {
        type: "category",
        boundaryGap: false,
        data: current.dates,
        axisLine: { lineStyle: { color: "#E2E8F0" } },
        axisTick: { show: false },
        axisLabel: { color: "#64748B", fontSize: 11, margin: 12 },
      },
      yAxis: [
        {
          type: "value",
          name: "体温 (℃)",
          min: 36.0,
          max: 38.5,
          interval: 0.5,
          nameTextStyle: { color: "#0284C7", fontSize: 11, padding: [0, 0, 4, 0] },
          axisLabel: { color: "#64748B", fontSize: 11 },
          splitLine: { lineStyle: { color: "#F1F5F9", type: "dashed" } },
        },
        {
          type: "value",
          name: "血糖 (mmol/L)",
          min: 4,
          max: 13,
          interval: 3,
          nameTextStyle: { color: "#059669", fontSize: 11, padding: [0, 0, 4, 0] },
          axisLabel: { color: "#64748B", fontSize: 11 },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "体温 (℃)",
          type: "line",
          yAxisIndex: 0,
          smooth: 0.42,
          symbol: "circle",
          symbolSize: 7,
          data: current.temperature,
          itemStyle: { color: "#0284C7", borderColor: "#FFFFFF", borderWidth: 2 },
          lineStyle: { width: 3, color: "#0284C7" },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: "rgba(14, 165, 233, 0.24)" },
              { offset: 1, color: "rgba(14, 165, 233, 0.01)" },
            ]),
          },
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { color: "#F43F5E", type: "dashed", width: 1.2 },
            label: {
              formatter: "38.0℃ 发热警戒",
              color: "#E11D48",
              fontSize: 10,
              position: "insideEndTop",
            },
            data: [{ yAxis: 38.0 }],
          },
        },
        {
          name: "空腹/指尖血糖 (mmol/L)",
          type: "line",
          yAxisIndex: 1,
          smooth: 0.42,
          symbol: "circle",
          symbolSize: 7,
          data: current.glucose,
          itemStyle: { color: "#10B981", borderColor: "#FFFFFF", borderWidth: 2 },
          lineStyle: { width: 3, color: "#10B981" },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: "rgba(16, 185, 129, 0.20)" },
              { offset: 1, color: "rgba(16, 185, 129, 0.01)" },
            ]),
          },
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { color: "#F59E0B", type: "dotted", width: 1.2 },
            label: {
              formatter: "6.1 正常上限",
              color: "#D97706",
              fontSize: 10,
              position: "insideStartBottom",
            },
            data: [{ yAxis: 6.1 }],
          },
        },
      ],
    };
  }, [current]);

  // 2. Donut Pie Chart (Follow-up & Triage Breakdown)
  const pieOption = useMemo<EChartsOption>(() => {
    const total = current.distribution.reduce((sum, item) => sum + item.value, 0);
    return {
      animationDuration: 700,
      tooltip: {
        trigger: "item",
        backgroundColor: "rgba(255, 255, 255, 0.96)",
        borderColor: "#E2E8F0",
        borderWidth: 1,
        textStyle: { color: "#0F172A", fontSize: 12 },
        formatter: "{b}：<b>{c} 次</b> ({d}%)",
      },
      legend: {
        bottom: 0,
        icon: "circle",
        itemWidth: 10,
        itemHeight: 10,
        itemGap: 14,
        textStyle: { color: "#475569", fontSize: 11.5 },
      },
      title: {
        text: `${total}`,
        subtext: "累计记录项",
        left: "center",
        top: "36%",
        textStyle: {
          fontSize: 28,
          fontWeight: 700,
          color: "#0F172A",
        },
        subtextStyle: {
          fontSize: 11,
          color: "#64748B",
        },
      },
      series: [
        {
          name: "随访与排查分布",
          type: "pie",
          radius: ["54%", "76%"],
          center: ["50%", "44%"],
          avoidLabelOverlap: true,
          padAngle: 3,
          itemStyle: {
            borderRadius: 8,
            borderColor: "#FFFFFF",
            borderWidth: 2,
          },
          label: { show: false },
          emphasis: {
            scale: true,
            scaleSize: 6,
            label: {
              show: false,
            },
          },
          data: current.distribution.map((d) => ({
            name: d.name,
            value: d.value,
            itemStyle: { color: d.color },
          })),
        },
      ],
    };
  }, [current]);

  // 3. Rounded Gradient Grouped Bar Chart (Daily Recovery Walking vs Target)
  const barOption = useMemo<EChartsOption>(() => {
    const unitLabel = range === "30d" ? "分钟/周" : "分钟/日";
    return {
      animationDuration: 750,
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        backgroundColor: "rgba(255, 255, 255, 0.96)",
        borderColor: "#E2E8F0",
        borderWidth: 1,
        textStyle: { color: "#0F172A", fontSize: 12 },
      },
      legend: {
        top: 2,
        right: 6,
        icon: "roundRect",
        itemWidth: 12,
        itemHeight: 8,
        textStyle: { color: "#475569", fontSize: 12 },
      },
      grid: {
        top: 42,
        left: 14,
        right: 14,
        bottom: 10,
        containLabel: true,
      },
      xAxis: {
        type: "category",
        data: current.dates,
        axisLine: { lineStyle: { color: "#E2E8F0" } },
        axisTick: { show: false },
        axisLabel: { color: "#64748B", fontSize: 11, margin: 10 },
      },
      yAxis: {
        type: "value",
        name: unitLabel,
        nameTextStyle: { color: "#64748B", fontSize: 11, padding: [0, 0, 4, 0] },
        axisLabel: { color: "#64748B", fontSize: 11 },
        splitLine: { lineStyle: { color: "#F1F5F9", type: "dashed" } },
      },
      series: [
        {
          name: "实际康复步行",
          type: "bar",
          barMaxWidth: 22,
          barGap: "18%",
          data: current.walkingActual,
          itemStyle: {
            borderRadius: [8, 8, 2, 2],
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: "#0284C7" },
              { offset: 1, color: "#22D3EE" },
            ]),
          },
          label: {
            show: current.dates.length <= 7,
            position: "top",
            color: "#0369A1",
            fontSize: 11,
            fontWeight: 600,
          },
        },
        {
          name: "阶段建议目标",
          type: "bar",
          barMaxWidth: 22,
          data: current.walkingTarget,
          itemStyle: {
            borderRadius: [8, 8, 2, 2],
            color: "#E2E8F0",
          },
        },
      ],
    };
  }, [current, range]);

  const kpis = [
    {
      label: `${current.label}平均体温`,
      value: current.summary.avgTemp,
      hint: "整体稳定在安全区间",
      icon: Thermometer,
      tone: "bg-sky-50 text-sky-600",
    },
    {
      label: "血糖回落趋势",
      value: current.summary.glucoseDrop,
      hint: "围术期应激逐步缓解",
      icon: TrendingDown,
      tone: "bg-emerald-50 text-emerald-600",
    },
    {
      label: "随访打卡依从率",
      value: current.summary.adherenceRate,
      hint: "按出院计划按时执行",
      icon: Activity,
      tone: "bg-cyan-50 text-cyan-600",
    },
    {
      label: `${current.label}累计步行`,
      value: `${current.summary.totalWalkMins} 分钟`,
      hint: "活动耐力稳步提升",
      icon: Footprints,
      tone: "bg-violet-50 text-violet-600",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header Banner + Time Range Switcher */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32 }}
        className="clinical-card relative overflow-hidden p-6 sm:p-7"
      >
        <div
          aria-hidden
          className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-gradient-to-br from-sky-200/40 to-cyan-100/20 blur-3xl"
        />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-sky-200/80 bg-sky-50/80 px-3 py-1 text-xs font-medium text-sky-700">
              <BarChart3 className="h-3.5 w-3.5" />
              Apache ECharts 实时可视化 · 折线图 / 饼图 / 柱状图
            </div>
            <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-slate-900">
              术后健康趋势与多维数据洞察
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              切换时间窗口即可平滑联动更新双轴体征折线图、随访结构环形饼图与每日步行达标柱状图。
            </p>
          </div>

          {/* Animated Range Pills */}
          <div className="inline-flex rounded-full border border-slate-200/80 bg-slate-50/90 p-1 shadow-xs self-start">
            {RANGES.map((item) => {
              const active = range === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setRange(item.id)}
                  className={`relative rounded-full px-4 py-1.5 text-xs sm:text-sm font-medium transition-colors ${
                    active ? "text-white" : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="analytics-range-pill"
                      transition={{ type: "spring", stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-gradient-to-r from-sky-600 to-cyan-500 shadow-sm"
                    />
                  )}
                  <span className="relative z-10">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </motion.section>

      {/* 4 Compact KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((kpi, idx) => {
          const Icon = kpi.icon;
          return (
            <motion.div
              key={kpi.label}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, delay: idx * 0.04 }}
              className="clinical-card p-4.5 flex items-center gap-3.5"
            >
              <div className={`h-11 w-11 shrink-0 rounded-2xl flex items-center justify-center ${kpi.tone}`}>
                <Icon className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-medium text-slate-500 truncate">{kpi.label}</div>
                <div className="mt-0.5 tabular-nums text-xl font-bold text-slate-900">
                  {kpi.value}
                </div>
                <div className="text-[11px] text-slate-400 truncate">{kpi.hint}</div>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Chart 1: Full-Width Dual-Axis Smooth Line Chart */}
      <motion.section
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="clinical-card p-5 sm:p-6"
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Activity className="h-4 w-4 text-sky-600" />
              体温与血糖双轴恢复折线图（{current.label}）
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              内置 38.0℃ 术后发热警戒线与 6.1 mmol/L 空腹血糖参考线，悬停可查看逐日精准对比。
            </p>
          </div>
          <span className="rounded-full bg-sky-50 border border-sky-200/70 px-2.5 py-0.5 text-[11px] font-medium text-sky-700">
            折线面积图 · ECharts Line
          </span>
        </div>
        <EChartCard option={lineOption} height={320} />
      </motion.section>

      {/* Chart 2 (Pie) & Chart 3 (Bar) Side-by-Side */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Donut Pie Chart */}
        <motion.section
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.38 }}
          className="lg:col-span-5 clinical-card p-5 sm:p-6 flex flex-col justify-between"
        >
          <div className="mb-2 flex items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <PieChart className="h-4 w-4 text-cyan-600" />
                随访打卡与排查状态占比
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                点击底部图例可动态筛选隐藏单项扇区。
              </p>
            </div>
            <span className="rounded-full bg-cyan-50 border border-cyan-200/70 px-2.5 py-0.5 text-[11px] font-medium text-cyan-700 shrink-0">
              环形饼图 · Pie
            </span>
          </div>
          <EChartCard option={pieOption} height={300} />
        </motion.section>

        {/* Right: Gradient Grouped Bar Chart */}
        <motion.section
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="lg:col-span-7 clinical-card p-5 sm:p-6 flex flex-col justify-between"
        >
          <div className="mb-2 flex items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-sky-600" />
                术后康复步行量与阶段目标对比
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                天青渐变柱代表实际完成量，浅灰柱代表当前术后阶段的建议目标。
              </p>
            </div>
            <span className="rounded-full bg-emerald-50 border border-emerald-200/70 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 shrink-0">
              渐变柱状图 · Bar
            </span>
          </div>
          <EChartCard option={barOption} height={300} />
        </motion.section>
      </div>

      {/* Bottom AI Trend Insight Strip */}
      <div className="clinical-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-sky-200/70 bg-gradient-to-r from-sky-50/70 via-white to-cyan-50/60">
        <div className="flex items-start gap-3">
          <div className="h-9 w-9 shrink-0 rounded-xl bg-gradient-to-br from-sky-500 to-cyan-500 text-white flex items-center justify-center shadow-sm">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <div className="text-xs font-semibold text-sky-700">AI 阶段趋势解读（演示摘要）</div>
            <p className="mt-1 text-sm leading-relaxed text-slate-700">
              {current.summary.aiInsight}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigate("chat")}
          className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-sky-200 px-4 py-2 text-xs font-semibold text-sky-700 shadow-xs hover:bg-sky-50 shrink-0 transition"
        >
          去 AI 对话继续咨询
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
};
