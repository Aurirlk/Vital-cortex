<template>
  <div class="analytics">
    <!-- 顶部：区间切换 + 关键指标 -->
    <section class="ph-card ph-card--raised">
      <div class="ph-card__header">
        <div>
          <h2 class="text-base font-semibold text-slate-900">健康趋势</h2>
          <p class="text-xs text-slate-500">{{ snapshot?.label }} · 体征与依从性变化</p>
        </div>
        <el-radio-group
          v-model="range"
          size="small"
          @change="onRangeChange"
        >
          <el-radio-button value="7d">近 7 天</el-radio-button>
          <el-radio-button value="14d">近 14 天</el-radio-button>
          <el-radio-button value="30d">近 30 天</el-radio-button>
        </el-radio-group>
      </div>
      <div class="ph-card__body">
        <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div v-for="kpi in kpis" :key="kpi.label" class="kpi">
            <p class="text-xs text-slate-500">{{ kpi.label }}</p>
            <p class="mt-1 text-xl font-semibold text-slate-900 num">{{ kpi.value }}</p>
          </div>
        </div>
        <p
          v-if="snapshot?.summary.aiInsight"
          class="mt-4 rounded-xl bg-sky-50/70 px-4 py-3 text-[13px] leading-relaxed text-sky-900"
        >
          <span class="font-semibold">AI 解读：</span>{{ snapshot.summary.aiInsight }}
        </p>
      </div>
    </section>

    <!-- 双图：体温血糖 / 打卡分布 -->
    <div class="grid grid-cols-1 gap-4 lg:grid-cols-5">
      <section class="ph-card ph-card--raised lg:col-span-3">
        <div class="ph-card__header">
          <h3 class="text-sm font-semibold text-slate-900">体温与血糖变化</h3>
          <div class="flex items-center gap-3 text-xs text-slate-500">
            <span class="flex items-center gap-1">
              <i class="dot dot--cyan" />体温 ℃
            </span>
            <span class="flex items-center gap-1">
              <i class="dot dot--blue" />血糖 mmol/L
            </span>
          </div>
        </div>
        <div class="ph-card__body">
          <div ref="lineRef" class="chart" style="height: 300px" />
        </div>
      </section>

      <section class="ph-card ph-card--raised lg:col-span-2">
        <div class="ph-card__header">
          <h3 class="text-sm font-semibold text-slate-900">打卡完成情况</h3>
        </div>
        <div class="ph-card__body">
          <div ref="pieRef" class="chart" style="height: 300px" />
        </div>
      </section>
    </div>

    <!-- 活动量柱状图 -->
    <section class="ph-card ph-card--raised">
      <div class="ph-card__header">
        <h3 class="text-sm font-semibold text-slate-900">每日活动量</h3>
        <p class="text-xs text-slate-500">实际步行 vs 阶段建议目标（分钟）</p>
      </div>
      <div class="ph-card__body">
        <div ref="barRef" class="chart" style="height: 260px" />
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import * as echarts from "echarts/core";
import { LineChart, PieChart, BarChart } from "echarts/charts";
import {
  GridComponent,
  TooltipComponent,
  LegendComponent,
} from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import { useEmit, useHostProps } from "../shared/useHost";
import type {
  AnalyticsRange,
  AnalyticsRangeSnapshot,
} from "../../services/apiContract";

/* 按需注册：只打包用到的三类图表，避免整包 echarts 进入岛 chunk */
echarts.use([
  LineChart,
  PieChart,
  BarChart,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  CanvasRenderer,
]);

interface AnalyticsHostProps {
  analytics: Record<AnalyticsRange, AnalyticsRangeSnapshot> | null;
  initialRange?: AnalyticsRange;
}

const hostProps = useHostProps<AnalyticsHostProps>();
const emit = useEmit();

const range = ref<AnalyticsRange>(hostProps.initialRange ?? "7d");
const lineRef = ref<HTMLDivElement | null>(null);
const pieRef = ref<HTMLDivElement | null>(null);
const barRef = ref<HTMLDivElement | null>(null);

const charts: Array<echarts.ECharts | null> = [];
let ro: ResizeObserver | null = null;

const snapshot = computed<AnalyticsRangeSnapshot | null>(
  () => hostProps.analytics?.[range.value] ?? null
);

const kpis = computed(() => {
  const s = snapshot.value;
  if (!s) return [];
  return [
    { label: "平均体温", value: s.summary.avgTemp },
    { label: "血糖变化", value: s.summary.glucoseDrop },
    { label: "打卡依从率", value: s.summary.adherenceRate },
    { label: "累计步行", value: `${s.summary.totalWalkMins} 分钟` },
  ];
});

const AXIS_STYLE = {
  axisLine: { lineStyle: { color: "rgba(15,23,42,0.10)" } },
  axisTick: { show: false },
  axisLabel: { color: "#94a3b8", fontSize: 11 },
  splitLine: { lineStyle: { color: "rgba(15,23,42,0.05)" } },
};

function renderAll() {
  const s = snapshot.value;
  if (!s) return;

  if (charts[0]) {
    charts[0].setOption(
      {
        grid: { left: 8, right: 8, top: 24, bottom: 8, containLabel: true },
        tooltip: { trigger: "axis" },
        xAxis: { type: "category", data: s.dates, boundaryGap: false, ...AXIS_STYLE },
        yAxis: [
          { type: "value", name: "℃", min: 35, max: 39, ...AXIS_STYLE },
          { type: "value", name: "mmol/L", ...AXIS_STYLE },
        ],
        series: [
          {
            name: "体温",
            type: "line",
            smooth: true,
            symbolSize: 6,
            data: s.temperature,
            lineStyle: { width: 2.5, color: "#06b6d4" },
            itemStyle: { color: "#06b6d4" },
            areaStyle: {
              color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                { offset: 0, color: "rgba(6,182,212,0.22)" },
                { offset: 1, color: "rgba(6,182,212,0)" },
              ]),
            },
          },
          {
            name: "血糖",
            type: "line",
            smooth: true,
            symbolSize: 6,
            yAxisIndex: 1,
            data: s.glucose,
            lineStyle: { width: 2.5, color: "#0ea5e9" },
            itemStyle: { color: "#0ea5e9" },
          },
        ],
      },
      { notMerge: true, lazyUpdate: true }
    );
  }

  if (charts[1]) {
    charts[1].setOption(
      {
        tooltip: { trigger: "item", formatter: "{b}<br/>{c} 次 ({d}%)" },
        legend: {
          bottom: 0,
          itemWidth: 8,
          itemHeight: 8,
          icon: "circle",
          textStyle: { color: "#64748b", fontSize: 11 },
        },
        series: [
          {
            type: "pie",
            radius: ["52%", "74%"],
            center: ["50%", "44%"],
            avoidLabelOverlap: true,
            label: { show: false },
            itemStyle: { borderColor: "#fff", borderWidth: 2 },
            data: s.distribution.map((d) => ({
              name: d.name,
              value: d.value,
              itemStyle: { color: d.color },
            })),
          },
        ],
      },
      { notMerge: true, lazyUpdate: true }
    );
  }

  if (charts[2]) {
    charts[2].setOption(
      {
        grid: { left: 8, right: 8, top: 24, bottom: 8, containLabel: true },
        tooltip: { trigger: "axis" },
        xAxis: { type: "category", data: s.dates, ...AXIS_STYLE },
        yAxis: { type: "value", name: "分钟", ...AXIS_STYLE },
        series: [
          {
            name: "实际",
            type: "bar",
            barMaxWidth: 26,
            data: s.walkingActual,
            itemStyle: {
              borderRadius: [6, 6, 0, 0],
              color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                { offset: 0, color: "#38bdf8" },
                { offset: 1, color: "#0284c7" },
              ]),
            },
          },
          {
            name: "目标",
            type: "line",
            step: "middle",
            symbol: "none",
            data: s.walkingTarget,
            lineStyle: { color: "#cbd5e1", type: "dashed", width: 2 },
          },
        ],
      },
      { notMerge: true, lazyUpdate: true }
    );
  }
}

function onRangeChange() {
  renderAll();
  emit({ type: "analytics:range", range: range.value });
}

watch(snapshot, renderAll);

onMounted(() => {
  const targets = [lineRef.value, pieRef.value, barRef.value];
  targets.forEach((el, i) => {
    if (!el) return;
    charts[i] = echarts.init(el, undefined, { renderer: "canvas", useDirtyRect: true });
  });
  ro = new ResizeObserver(() => charts.forEach((c) => c?.resize()));
  targets.forEach((el) => el && ro?.observe(el));
  renderAll();
});

onBeforeUnmount(() => {
  ro?.disconnect();
  charts.forEach((c) => c?.dispose());
  charts.length = 0;
});
</script>

<style scoped>
.analytics {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.kpi {
  padding: 12px 14px;
  border-radius: 12px;
  background: var(--ph-surface-muted);
}
.chart {
  width: 100%;
}
.dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
}
.dot--cyan {
  background: #06b6d4;
}
.dot--blue {
  background: #0ea5e9;
}
</style>
