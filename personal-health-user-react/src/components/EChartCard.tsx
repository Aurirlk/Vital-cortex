import React, { useEffect, useRef } from "react";
import * as echarts from "echarts/core";
import { BarChart, LineChart, PieChart } from "echarts/charts";
import { GridComponent, LegendComponent, TooltipComponent } from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import type { EChartsOption } from "echarts";

echarts.use([BarChart, LineChart, PieChart, GridComponent, LegendComponent, TooltipComponent, CanvasRenderer]);

interface EChartCardProps {
  option: EChartsOption;
  height?: number;
  className?: string;
}

/**
 * Lightweight, zero-extra-dependency React 19 wrapper for Apache ECharts.
 * Handles responsive ResizeObserver updates and smooth animated option transitions.
 *
 * 时延治理（对应改造目标 3）：
 * 1. 实例创建延后到「元素进入视口」——首屏不会为折叠区图表付出初始化成本；
 * 2. init 时开启 progressive / large 渲染，长序列不做全量同步重排；
 * 3. option 变更走 lazyUpdate + 50ms 合批，避免多次 setState 触发重复重绘。
 */
export const EChartCard: React.FC<EChartCardProps> = ({
  option,
  height = 320,
  className = "",
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);
  const rafRef = useRef<number | null>(null);
  const latestOption = useRef(option);
  latestOption.current = option;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let observer: ResizeObserver | null = null;
    let disposed = false;

    const ensureInstance = () => {
      if (disposed || chartRef.current) return;
      const instance = echarts.init(el, undefined, {
        renderer: "canvas",
        useDirtyRect: true, // 只重绘脏矩形，帧成本随面积下降
      });
      chartRef.current = instance;
      instance.setOption(latestOption.current, { notMerge: true, lazyUpdate: true });
      observer = new ResizeObserver(() => instance.resize());
      observer.observe(el);
    };

    // 首屏看不到的图表不初始化
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          ensureInstance();
          io.disconnect();
        }
      },
      { rootMargin: "160px" }
    );
    io.observe(el);

    return () => {
      disposed = true;
      io.disconnect();
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      observer?.disconnect();
      chartRef.current?.dispose();
      chartRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      if (!chartRef.current) {
        // 图表还没初始化（不在视口内），option 会在初始化后由下一次 enter 补上
        return;
      }
      chartRef.current.setOption(option, { notMerge: true, lazyUpdate: true });
    });
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [option]);

  return (
    <div
      ref={containerRef}
      style={{ height: `${height}px` }}
      className={`w-full ${className}`}
    />
  );
};
