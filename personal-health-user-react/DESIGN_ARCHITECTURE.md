# PersonalHealth 用户端（TS + React）UI 风格与接线架构设计

> 目录：`D:\Program\HealthAgent\PersonalHealth\personal-health-user-react`  
> 定位：面向患者与普通用户的独立现代前端重构原型（不动原 Vue 仓库与 Java 后端代码），先以完整可交互 Mock 验证画风、动效与交互流，后续通过统一 Service Adapter 零痛接线。

---

## 1. 视觉画风规范：科技明亮白洁风（Bright Clinical Tech）

告别传统医疗后台的厚重灰蓝框与杂乱多级菜单，采用**苹果健康 + 现代临床科技工作台**的明亮通透语言：

- **色彩体系（高明度、低视觉压迫）**
  - **画布底色**：极浅冷白 `#F6FAFD` 叠加极淡青蓝弥散光晕（仅 6%–8% 透明度，保持白洁感，不做暗黑风）
  - **卡片表面**：纯白 `#FFFFFF` + 轻玻璃态顶部栏 `rgba(255, 255, 255, 0.82)` + `backdrop-filter: blur(16px)`
  - **边框与阴影**：极细冷灰描边 `1px solid rgba(15, 23, 42, 0.07)` + 弥散浮层投影 `0 12px 32px -12px rgba(2, 132, 199, 0.10)`
  - **科技主色**：清澈天青蓝 `#0284C7` → 科技青 `#06B6D4`（用于主按钮、激活胶囊、语音导读高亮光圈）
  - **临床语义色（高辨识度但不刺眼）**：
    - 正常 / 绿牌：`#10B981`（浅底 `#ECFDF5`）
    - 关注 / 黄牌：`#F59E0B`（浅底 `#FFFBEB`）
    - 急诊 / 红牌与高危语音高亮：`#F43F5E`（浅底 `#FFF1F2`）
- **排版与信息密度**
  - 大标题清爽干练，体征/检验指标一律开启 `font-variant-numeric: tabular-nums`（等宽数字对齐）
  - 每屏聚焦 1 个主任务，中老年患者高频按钮保持 ≥ 44px 舒适触控热区

---

## 2. 动效语言（Framer Motion + CSS 轻科技微动效）

动效原则：**克制、丝滑、有状态反馈，绝不花哨卡顿**。

1. **导航胶囊弹性切换**：左侧/顶部激活态使用 Framer Motion `layoutId` 弹性滑块，切页自带 220ms 轻上浮淡入。
2. **卡片交错入场（Stagger）**：首屏指标卡、报告项、任务卡片按 45ms 间隔依次浮现，hover 时微抬 2px 并点亮边缘微光。
3. **语音导读同步高亮（核心特色交互）**：
   - 当系统朗读症状排查卡片选项时，正在朗读的卡片实时触发 **鲜艳青蓝（常规项）或珊瑚红（高危红旗项）边框流光 + 呼吸脉冲光晕**；
   - 其余未读到的卡片保持**纯净白色**；
   - 患者一旦点击任一选项（`有 / 无 / 未测 / 没注意`），立即打断语音高亮、弹簧回弹锁态，并实时同步右侧结构化状态预览。
4. **AI 思考与流式脉冲**：问诊输出态展示柔顺青蓝光点脉冲与逐字流式渲染效果。

---

## 3. 信息架构收敛（从 14 个零散路由收束为 4 大核心区）

| 一级导航 | 聚合的原用户端能力 | 核心交互元素 |
| :--- | :--- | :--- |
| **健康总览** | `Home` + `Record` + `UserHealthModel` | 术后/日常恢复进度环、体征微折线卡、今日待办直达、异常报告速览 |
| **AI 智诊随访** | `AiAnalysis` + `Assistant` + `Vital-cortex` 思路二/三 | 问前术式/天数点选条、语音同步高亮排查卡片、流式对话区、实时三态事实栏 |
| **随访计划** | `Followup` + `Appointment` | 时间轴式打卡任务、状态筛选胶囊、弹性打卡弹窗、复诊提醒 |
| **检验报告** | `Report` + OCR 蒸馏视图 | 异常指标置顶提纯卡（标明升降箭头与参考区间条）、正常项折叠、拖拽上传区 |

---

## 4. 后期接线架构（Adapter 解耦，先 Mock 后接真实后端）

所有数据获取与 AI 交互统一收敛在 `src/services/` 下：

- `src/services/apiContract.ts`：定义标准 TypeScript 契约与后端端点映射：
  - **对接 `PersonalHealth` Java 后端**（JWT header `token`）：
    - `POST /ai/chat` & `POST /ai/chat/stream`（SSE 流式问诊）
    - `GET /followup/task/patient/{patientId}` & `POST /followup/checkin`
    - `POST /voice/asr`（录音转文字）& `POST /voice/tts`（逐选项语音合成 mp3，驱动高亮队列）
  - **对接 `Vital-cortex` 分诊引擎（HTTP）**：
    - `GET /triage/presets`（拉取术式/术后天数与排查卡片）
    - `POST /triage/evaluate`（提交四态卡片 + 补充口述 + OCR，返回红黄绿定级与四栏摘要）
- `src/services/mockService.ts`：当前阶段内置高仿真 Mock（含流式输出、语音朗读计时高亮引擎、打卡状态更新），后期切换真实接口只需替换服务实现，页面组件零改动。
