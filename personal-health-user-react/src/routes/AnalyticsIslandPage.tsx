import { useCallback, useMemo, useState } from "react";
import type { EChartsOption } from "echarts";
import { EChartCard } from "../components/EChartCard";
import { card, control, Feedback, SignedIn, useLoad } from "../pages/FeatureControls";
import { healthApi } from "../services/healthApi";

export function AnalyticsIslandPage() {
  return <div className="space-y-4">
    <h1 className="text-xl font-semibold">评估报告</h1>
    <SignedIn><MetricTrends /></SignedIn>
  </div>;
}

function MetricTrends() {
  const [days, setDays] = useState(7);
  const [metric, setMetric] = useState("");
  const [revision, setRevision] = useState(0);
  const trends = useLoad(useCallback(() => healthApi.getMetricTrends(days), [days, revision]));
  const metricKey = (item: { name: string; unit: string }) => JSON.stringify([item.name, item.unit]);
  const selected = trends.data?.find((item) => metricKey(item) === metric) ?? trends.data?.[0];
  const option = useMemo<EChartsOption>(() => ({
    animation: false,
    tooltip: { trigger: "axis" },
    grid: { left: 60, right: 20, top: 35, bottom: 40 },
    xAxis: { type: "category", data: selected?.points.map((point) => point.date) ?? [] },
    yAxis: { type: "value", name: selected?.unit, scale: true },
    series: [{
      type: "line",
      showSymbol: true,
      showAllSymbol: true,
      symbol: "circle",
      symbolSize: 8,
      data: selected?.points.map((point) => ({
        value: point.value,
        itemStyle: { color: point.status === "normal" ? "#0369a1" : "#be123c" },
      })) ?? [],
    }],
  }), [selected]);

  return <section className={`${card} space-y-4`}>
    <h2 className="font-semibold">体征趋势</h2>
    <p className="text-sm text-slate-600">同一指标一天有多条数值记录时，显示当天最后一条。</p>
    <div className="flex flex-wrap gap-2">
      <label className="grid gap-1 text-sm">日期范围
        <select className={control} value={days} onChange={(e) => setDays(Number(e.target.value))}>
          {[7, 14, 30].map((day) => <option key={day} value={day}>近 {day} 天</option>)}
        </select>
      </label>
      {selected && <label className="grid gap-1 text-sm">指标
        <select className={control} value={metricKey(selected)} onChange={(e) => setMetric(e.target.value)}>
          {trends.data?.map((item) => <option key={metricKey(item)} value={metricKey(item)}>{item.name} {item.unit}</option>)}
        </select>
      </label>}
      {trends.error && <button className={control} onClick={() => setRevision((n) => n + 1)}>重试</button>}
    </div>
    <Feedback {...trends} />
    {trends.data?.length === 0 && <p>这段时间暂无可绘制的体征数值记录。</p>}
    {selected && <>
      <EChartCard option={option} height={280} />
      <details>
        <summary className="cursor-pointer text-sm text-sky-800">查看数值明细</summary>
        <ul className="space-y-1 pt-2 text-sm">
          {selected.points.map((point) => <li key={point.date}>
            {point.date} · {point.value} {selected.unit} · {point.status === "normal" ? "参考范围内" : "异常"}
          </li>)}
        </ul>
      </details>
    </>}
  </section>;
}
