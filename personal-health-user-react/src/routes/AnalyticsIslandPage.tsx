import React from "react";
import { VueIsland } from "../bridge/VueIsland";
import { useHealthData } from "../context/HealthDataContext";

/**
 * 评估报告页 —— Vue 3 + Element Plus 岛
 * 承载趋势图（ECharts 按需注册）与四栏交接单展示。
 *
 * 后端目前没有趋势聚合接口：error 时必须明确提示；
 * 只有显式允许 Mock（开发期）才展示演示数据，并带可见标识。
 */
export const AnalyticsIslandPage: React.FC = () => {
  const { analytics } = useHealthData();

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-[22px] font-semibold tracking-tight text-slate-900">评估报告</h1>
        <p className="mt-1 text-sm text-slate-500">
          体征趋势、打卡依从性与恢复进展，一屏掌握。
        </p>
      </header>

      {analytics.status === "loading" && <div className="ph-skeleton h-80 w-full rounded-2xl" />}

      {analytics.status === "error" && (
        <div className="ph-card">
          <div className="ph-card__body flex flex-col items-center justify-center gap-2 py-16 text-center">
            <p className="text-sm font-medium text-slate-700">趋势数据暂时取不到</p>
            <p className="text-xs text-slate-400">{analytics.error}</p>
          </div>
        </div>
      )}

      {analytics.status === "mock" && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-800">
          当前趋势为演示数据（后端没有趋势聚合接口），请勿据此判断恢复情况。
        </div>
      )}

      {analytics.data && (
        <VueIsland
          name="analytics"
          minHeight={520}
          props={{ analytics: analytics.data, initialRange: "7d" }}
        />
      )}
    </div>
  );
};
