import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type {
  AnalyticsRange,
  AnalyticsRangeSnapshot,
  FollowupTask,
  LabReport,
  ProcedurePreset,
  UserProfile,
  VitalMetric,
} from "../services/apiContract";
import { healthApi } from "../services/healthApi";
import { mockHealthApi } from "../services/mockService";
import { authStore } from "../services/http";

/* ============================================================================
 * 全局数据上下文
 *
 * 语义红线（本次返工重点）：
 *  1. **空数据 ≠ 请求失败**：接口成功返回空数组就是空态，绝不回落 Mock。
 *  2. Mock 只在显式允许时启用（开发模式或 VITE_ALLOW_MOCK=1），
 *     并且状态为 "mock" 时页面必须显示可见标识，不能拿假数据冒充用户数据。
 *  3. 用户身份来自 GET /user/info，禁止写死示例人物。
 *  4. 未登录（无 token）时不发任何业务请求，避免 401 触发跳登录。
 * ==========================================================================*/

/** 是否允许回落 Mock：开发期、显式开关，或用户主动进入演示模式 */
export const ALLOW_MOCK =
  import.meta.env.DEV === true || import.meta.env.VITE_ALLOW_MOCK === "1";

const DEMO_KEY = "ph_demo";

/** 演示模式：用户从首页「演示工作台」主动进入，全程使用 Mock 数据并在界面标注 */
export function isDemoMode(): boolean {
  return sessionStorage.getItem(DEMO_KEY) === "1";
}
export function enterDemoMode(): void {
  sessionStorage.setItem(DEMO_KEY, "1");
}
export function exitDemoMode(): void {
  sessionStorage.removeItem(DEMO_KEY);
}
const mockAllowed = () => ALLOW_MOCK || isDemoMode();

export type SliceStatus = "idle" | "loading" | "ready" | "error" | "mock";

export interface DataState<T> {
  data: T;
  status: SliceStatus;
  error?: string;
}

export interface HealthDataContextValue {
  me: DataState<UserProfile | null>;
  vitals: DataState<VitalMetric[]>;
  presets: DataState<ProcedurePreset[]>;
  tasks: DataState<FollowupTask[]>;
  reports: DataState<LabReport[]>;
  analytics: DataState<Record<AnalyticsRange, AnalyticsRangeSnapshot> | null>;
  pendingCount: number;
  patientName: string;
  checkin: (taskId: string, note: string) => Promise<void>;
  refresh: (slice: "me" | "vitals" | "presets" | "tasks" | "reports" | "analytics") => void;
}

const EMPTY = <T,>(data: T): DataState<T> => ({ data, status: "idle" });

export const HealthDataContext = createContext<HealthDataContextValue>({
  me: EMPTY<UserProfile | null>(null),
  vitals: EMPTY<VitalMetric[]>([]),
  presets: EMPTY<ProcedurePreset[]>([]),
  tasks: EMPTY<FollowupTask[]>([]),
  reports: EMPTY<LabReport[]>([]),
  analytics: EMPTY<Record<AnalyticsRange, AnalyticsRangeSnapshot> | null>(null),
  pendingCount: 0,
  patientName: "",
  checkin: async () => {},
  refresh: () => {},
});

export const useHealthData = () => useContext(HealthDataContext);

/** 通用切片加载器：成功即 ready（空也算成功）；失败按是否允许 Mock 决定 */
function useSlice<T>(
  loader: () => Promise<T>,
  fallback: (() => Promise<T>) | null,
  initial: T
): [DataState<T>, () => void] {
  const [state, setState] = useState<DataState<T>>({ data: initial, status: "idle" });

  const load = useCallback(() => {
    let alive = true;
    const demo = isDemoMode();

    // 未登录且非演示模式：不发业务请求，避免 401 把匿名访客踢到登录页
    if (!authStore.token && !demo) {
      setState({ data: initial, status: "idle" });
      return () => {
        alive = false;
      };
    }

    setState((prev) => ({ data: prev.data, status: "loading" }));

    // 演示模式：直接用 Mock，不打真实接口（否则 401 会跳登录）
    const run = demo && fallback ? fallback : loader;

    run()
      .then((data) => {
        if (!alive) return;
        setState({ data, status: demo ? "mock" : "ready" });
      })
      .catch((err: unknown) => {
        if (!alive) return;
        const message = (err as Error)?.message || "加载失败";
        if (fallback && mockAllowed()) {
          fallback()
            .then((data) => {
              if (!alive) return;
              setState({ data, status: "mock", error: message });
            })
            .catch(() => {
              if (!alive) return;
              setState({ data: initial, status: "error", error: message });
            });
          return;
        }
        setState({ data: initial, status: "error", error: message });
      });

    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => load(), [load]);

  return [state, load];
}

export const HealthDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [me, reloadMe] = useSlice<UserProfile | null>(
    () => healthApi.getMe(),
    () => mockHealthApi.getMe(),
    null
  );

  const [vitals, reloadVitals] = useSlice<VitalMetric[]>(
    () => healthApi.getVitals(),
    () => mockHealthApi.getVitals(),
    []
  );

  const [presets, reloadPresets] = useSlice<ProcedurePreset[]>(
    () => healthApi.getPresets(),
    () => mockHealthApi.getPresets(),
    []
  );

  const [tasks, reloadTasks] = useSlice<FollowupTask[]>(
    () => healthApi.getFollowupTasks(),
    () => mockHealthApi.getFollowupTasks(),
    []
  );

  const [reports, reloadReports] = useSlice<LabReport[]>(
    () => healthApi.getReports(),
    () => mockHealthApi.getReports(),
    []
  );

  const [analytics, reloadAnalytics] = useSlice<
    Record<AnalyticsRange, AnalyticsRangeSnapshot> | null
  >(
    () => healthApi.getAnalytics(),
    () => mockHealthApi.getAnalytics(),
    null
  );

  const checkin = useCallback(
    async (taskId: string, note: string) => {
      // 失败必须向上抛：旧端会提示「打卡失败，请稍后再试」，不能静默吞掉
      await healthApi.submitCheckin(taskId, note);
      reloadTasks();
    },
    [reloadTasks]
  );

  /** 待办数：仅统计仍需用户行动的状态（待开始 / 进行中 / 已逾期），与旧端 status<2 一致 */
  const pendingCount = useMemo(
    () => tasks.data.filter((t) => t.status !== "completed").length,
    [tasks.data]
  );

  const value = useMemo<HealthDataContextValue>(
    () => ({
      me,
      vitals,
      presets,
      tasks,
      reports,
      analytics,
      pendingCount,
      patientName: me.data?.userName ?? "",
      checkin,
      refresh: (slice) => {
        const map = {
          me: reloadMe,
          vitals: reloadVitals,
          presets: reloadPresets,
          tasks: reloadTasks,
          reports: reloadReports,
          analytics: reloadAnalytics,
        } as const;
        (map[slice] ?? (() => {}))();
      },
    }),
    [
      me,
      vitals,
      presets,
      tasks,
      reports,
      analytics,
      pendingCount,
      checkin,
      reloadMe,
      reloadVitals,
      reloadPresets,
      reloadTasks,
      reloadReports,
      reloadAnalytics,
    ]
  );

  return <HealthDataContext.Provider value={value}>{children}</HealthDataContext.Provider>;
};
