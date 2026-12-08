/* ============================================================================
 * Element Plus 按需组件注册表
 *
 * 两个必须注意的坑（都是踩过的）：
 *
 * 1. 不能用模板字符串 `import(\`element-plus/...\${name}\`)`：
 *    Vite 无法静态分析，产物残留裸模块说明符，浏览器报
 *    "Failed to resolve module specifier"。
 *
 * 2. radio/index.mjs 的 **default 导出是 ElRadio**，不是 ElRadioGroup。
 *    用 `import ElRadioGroup from ".../radio/index.mjs"` 拿到的是 ElRadio，
 *    于是 `<el-radio-group>` 永远注册不上，被当成原生未知标签渲染，
 *    Element Plus 的按钮样式全部失效（页面退化成原生单选圆点）。
 *    → 必须用**具名导入**。
 *
 * 新增 el-* 用法时同步补充：具名导入 + 对应 style/css + COMPONENTS。
 * ==========================================================================*/

import type { App } from "vue";

import { ElButton } from "element-plus/es/components/button/index.mjs";
import { ElRadio, ElRadioGroup, ElRadioButton } from "element-plus/es/components/radio/index.mjs";
import { ElInput } from "element-plus/es/components/input/index.mjs";
import { ElDivider } from "element-plus/es/components/divider/index.mjs";
import { ElIcon } from "element-plus/es/components/icon/index.mjs";

import "element-plus/es/components/base/style/css";
import "element-plus/es/components/button/style/css";
import "element-plus/es/components/radio/style/css";
import "element-plus/es/components/input/style/css";
import "element-plus/es/components/divider/style/css";
import "element-plus/es/components/icon/style/css";

const COMPONENTS = [
  ElButton,
  ElRadio,
  ElRadioGroup,
  ElRadioButton,
  ElInput,
  ElDivider,
  ElIcon,
];

export function installElementPlus(app: App): void {
  COMPONENTS.forEach((comp) => {
    const name = (comp as { name?: string }).name;
    if (name) app.component(name, comp);
  });
}
