import { inject } from "vue";
import { PH_PROPS, PH_EMIT } from "./createIsland";

/**
 * 读取宿主传入的 props（reactive 容器，宿主 update 时自动触发渲染）
 */
export function useHostProps<T extends object>(): T {
  const store = inject<Record<string, unknown>>(PH_PROPS);
  if (!store) {
    throw new Error("[vue-island] 必须在 createIsland 挂载的上下文中使用 useHostProps");
  }
  return store as unknown as T;
}

/**
 * 向宿主 React 侧派发事件。
 * 约定 payload 形状：{ type: string; [key: string]: unknown }
 */
export function useEmit(): (payload: Record<string, unknown>) => void {
  const emit = inject<(payload: unknown) => void>(PH_EMIT);
  if (!emit) {
    throw new Error("[vue-island] 必须在 createIsland 挂载的上下文中使用 useEmit");
  }
  return emit;
}
