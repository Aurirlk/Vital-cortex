import { useEffect, useMemo, useRef, useState } from "react";

/* ============================================================================
 * VueIsland —— React 外壳中挂载 Vue 3 + Element Plus 应用的通用桥
 *
 * 设计约束（与 docs/02-技术架构方案.md §2.1 一一对应）：
 *  1. Vue 岛代码走 import() 懒加载，不进入首屏主 chunk；
 *  2. 每次挂载创建独立 createApp 实例，卸载时 unmount，杜绝监听器残留；
 *  3. props 通过 reactive 容器注入（不重新挂载），减少重建成本；
 *  4. Vue 侧事件统一经 emit('ph-event', payload) 上行到 React onEvent；
 *  5. 岛内异常经 errorHandler 上报，React 侧渲染降级卡片而非白屏；
 *  6. Element Plus 的 CSS 变量覆盖限定在 .vue-island 作用域内。
 * ==========================================================================*/

/** Vue 岛暴露给宿主的最小接口，由 src/vue-islands/index.ts 实现 */
export interface VueIslandModule<P = Record<string, unknown>> {
  /** 创建 Vue 应用实例并挂载到 el（Element Plus 按需加载为异步） */
  mount: (
    el: HTMLElement,
    props: P,
    emit: (payload: unknown) => void
  ) => IslandHandle | Promise<IslandHandle>;
}

export interface IslandHandle {
  /** 更新外部 props（深比较后才调用） */
  update: (props: Record<string, unknown>) => void;
  /** 卸载并释放资源 */
  unmount: () => void;
}

export type IslandName = "triage" | "analytics";

type AnyIslandModule = VueIslandModule<Record<string, unknown>>;

/** 岛加载器：静态映射，Vite 才能做静态分析并自动分包 */
const LOADERS: Record<IslandName, () => Promise<AnyIslandModule>> = {
  triage: () =>
    import("../vue-islands/triage").then((m) => m.default as unknown as AnyIslandModule),
  analytics: () =>
    import("../vue-islands/analytics").then((m) => m.default as unknown as AnyIslandModule),
};

export interface VueIslandProps<P> {
  name: IslandName;
  props: P;
  onEvent?: (payload: unknown) => void;
  /** 加载中骨架，避免岛出现前布局塌陷 */
  fallback?: React.ReactNode;
  className?: string;
  /** 岛最小高度，固定占位防止 CLS */
  minHeight?: number;
}

/** 浅层结构比较，props 未变时不触发 update，避免无谓重渲染 */
function shallowEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  const ka = Object.keys(a as object);
  const kb = Object.keys(b as object);
  if (ka.length !== kb.length) return false;
  return ka.every((k) =>
    Object.is((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k])
  );
}

const DefaultFallback: React.FC = () => (
  <div className="space-y-4 py-2">
    <div className="ph-skeleton h-28 w-full" />
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <div className="ph-skeleton h-40 w-full" />
      <div className="ph-skeleton h-40 w-full" />
    </div>
  </div>
);

export function VueIsland<P extends object>({
  name,
  props,
  onEvent,
  fallback,
  className = "",
  minHeight = 240,
}: VueIslandProps<P>) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const handleRef = useRef<IslandHandle | null>(null);
  // 用 ref 持有最新的 onEvent，避免它变化导致整岛重建
  const emitRef = useRef<(p: unknown) => void>(() => {});
  const [status, setStatus] = useState<"idle" | "ready" | "failed" | "closed">("idle");

  emitRef.current = (payload: unknown) => onEvent?.(payload);

  // props 用 ref 持有首帧值，供挂载时读取（声明必须在挂载 effect 之前）
  const propsRef = useRef(props);
  useEffect(() => {
    const prev = propsRef.current;
    propsRef.current = props;
    if (!handleRef.current || shallowEqual(prev, props)) return;
    handleRef.current.update(props as Record<string, unknown>);
  }, [props]);

  // 只在 name 变化时建立/销毁
  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    let cancelled = false;

    LOADERS[name]()
      .then((mod) =>
        mod.mount(el, propsRef.current as Record<string, unknown>, (p) =>
          emitRef.current(p)
        )
      )
      .then((handle) => {
        handleRef.current = handle;
        if (cancelled) {
          handle.unmount();
          return;
        }
        setStatus("ready");
      })
      .catch((err) => {
        if (cancelled) return;
        console.error(`[VueIsland:${name}] 加载失败`, err);
        setStatus("failed");
      });

    return () => {
      cancelled = true;
      handleRef.current?.unmount();
      handleRef.current = null;
      setStatus("idle");
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name]);

  const body = useMemo(() => {
    if (status === "failed") {
      return (
        <div className="ph-card ph-card--raised">
          <div className="ph-card__body flex flex-col items-center justify-center gap-3 py-12 text-center">
            <p className="text-sm font-medium text-slate-700">这个模块暂时加载不出来</p>
            <p className="text-xs text-slate-400">可能是网络问题，请刷新页面重试</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-2 rounded-full bg-sky-600 px-4 py-2 text-xs font-medium text-white hover:bg-sky-700"
            >
              重新加载
            </button>
          </div>
        </div>
      );
    }
    return null;
  }, [status]);

  return (
    <div className={className} style={{ minHeight: status === "ready" ? undefined : minHeight }}>
      {status !== "ready" && (body ?? fallback ?? <DefaultFallback />)}
      <div ref={hostRef} className="vue-island" />
    </div>
  );
}
