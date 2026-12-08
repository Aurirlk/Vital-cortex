import { createApp, h, reactive, type App, type Component } from "vue";
import type { IslandHandle } from "../../bridge/VueIsland";
import { installElementPlus } from "./elementPlus";

/* ============================================================================
 * Vue 岛工厂
 *
 * 每个岛 = 一个 Vue 应用实例。宿主（React）只关心三件事：
 *   ① mount(el, props, emit)  建立
 *   ② update(props)           增量更新
 *   ③ unmount()               销毁
 *
 * props 契约：Vue 侧组件通过 inject('phProps') 读取 reactive 容器，
 *            这样宿主 update 时不需要重建应用，也不会丢组件内部状态。
 * 事件契约：组件 inject('phEmit') 得到 (payload) => void。
 *
 * Element Plus 按需加载：见 ./elementPlus.ts —— 只注册岛内实际用到的组件，
 * 避免整包（约 800KB）进入岛 chunk（docs/02 §4 首屏体积治理）。
 * ==========================================================================*/

export const PH_PROPS = Symbol("ph-props");
export const PH_EMIT = Symbol("ph-emit");

/** 把一个 Vue 根组件包装成宿主可用的岛模块 */
export function createIsland<Props extends object>(
  Root: Component,
  options: { withElementPlus?: boolean } = {}
) {
  const { withElementPlus = true } = options;

  return {
    async mount(
      el: HTMLElement,
      initialProps: Props,
      emit: (payload: unknown) => void
    ): Promise<IslandHandle> {
      const propsStore = reactive({ ...initialProps }) as Record<string, unknown>;

      const app: App = createApp({
        name: "PhIslandRoot",
        setup() {
          return () => h(Root, { ...propsStore });
        },
      });

      app.provide(PH_PROPS, propsStore);
      app.provide(PH_EMIT, (payload: unknown) => emit(payload));

      app.config.errorHandler = (err, _instance, info) => {
        console.error(`[VueIsland] 运行时异常 @${info}`, err);
        emit({ type: "island:error", message: String(err) });
      };

      if (withElementPlus) {
        installElementPlus(app);
      }

      app.mount(el);

      return {
        update(nextProps) {
          Object.keys(nextProps).forEach((key) => {
            propsStore[key] = (nextProps as Record<string, unknown>)[key];
          });
        },
        unmount() {
          app.unmount();
        },
      };
    },
  };
}
