<template>
  <div class="triage">
    <!-- ① 场景选择 -->
    <section class="ph-card ph-card--raised">
      <div class="ph-card__header">
        <div class="flex min-w-0 items-center gap-3">
          <el-icon class="shrink-0 text-[18px] text-sky-600"><FirstAidKit /></el-icon>
          <div class="min-w-0">
            <h2 class="text-base font-semibold text-slate-900">这次想排查什么问题？</h2>
            <p class="mt-0.5 text-[13px] text-slate-500">
              选择您的情况，系统会自动匹配对应的恢复预期。
            </p>
          </div>
        </div>
        <span v-if="activePreset" class="ph-tag ph-tag--brand num shrink-0">
          {{ activePreset.stageLabel }}
        </span>
      </div>
      <div class="ph-card__body space-y-4">
        <el-radio-group v-model="selectedPresetId" class="preset-group">
          <el-radio-button
            v-for="preset in presets"
            :key="preset.id"
            :value="preset.id"
          >
            {{ preset.title }}
          </el-radio-button>
        </el-radio-group>

        <p class="rounded-xl bg-sky-50/70 px-4 py-3.5 text-[13px] leading-relaxed text-slate-700">
          <span class="font-semibold text-slate-900">本阶段预期：</span>
          {{ activePreset?.expectedSummary }}
        </p>
      </div>
    </section>

    <!-- ② 卡片排查 -->
    <section class="ph-card ph-card--raised">
      <div class="ph-card__header">
        <div>
          <h2 class="text-base font-semibold text-slate-900">请逐项确认以下情况</h2>
          <p class="mt-0.5 text-[13px] text-slate-500">
            跟着语音走，听到哪一张就看哪一张，点一下即可。
          </p>
        </div>
        <div class="flex items-center gap-2">
          <el-button
            size="small"
            :type="voiceOn ? 'primary' : 'default'"
            :disabled="!ttsSupported"
            @click="toggleVoice"
          >
            <el-icon class="mr-1"><component :is="voiceOn ? 'Mute' : 'Microphone'" /></el-icon>
            {{ voiceOn ? "关闭语音导读" : "开启语音导读" }}
          </el-button>
          <span class="text-xs text-slate-400 num">
            {{ answeredCount }} / {{ cards.length }}
          </span>
        </div>
      </div>

      <div class="ph-card__body">
        <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
          <article
            v-for="(card, idx) in cards"
            :key="card.id"
            class="symptom-card"
            :class="{
              'symptom-card--red': card.severityHint === 'red_flag',
              'symptom-card--speaking': speakingIndex === idx,
              'symptom-card--answered': !!answers[card.id],
            }"
            @click="focusCard(idx)"
          >
            <header class="flex items-start justify-between gap-2">
              <div class="flex items-center gap-2">
                <span
                  class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold num"
                  :class="
                    card.severityHint === 'red_flag'
                      ? 'bg-rose-50 text-rose-600'
                      : 'bg-sky-50 text-sky-600'
                  "
                >
                  {{ idx + 1 }}
                </span>
                <h3 class="text-sm font-semibold text-slate-900">{{ card.shortLabel }}</h3>
              </div>
              <span
                v-if="card.severityHint === 'red_flag'"
                class="ph-tag ph-tag--danger"
              >
                重要
              </span>
            </header>

            <p class="mt-2 text-[13px] leading-relaxed text-slate-600">
              {{ card.question }}
            </p>

            <div class="mt-3 grid grid-cols-4 gap-2">
              <button
                v-for="opt in ANSWER_OPTIONS"
                :key="opt.value"
                type="button"
                class="answer-btn"
                :class="{ 'answer-btn--active': answers[card.id] === opt.value }"
                @click.stop="pickAnswer(card.id, opt.value)"
              >
                {{ opt.label }}
              </button>
            </div>
          </article>
        </div>
      </div>

      <div class="ph-card__footer justify-between !px-5">
        <p class="text-xs text-slate-500">
          <template v-if="unansweredCount > 0">
            还剩 <span class="font-semibold text-slate-800 num">{{ unansweredCount }}</span> 项未确认
          </template>
          <template v-else>已全部确认，可以生成评估了</template>
        </p>
        <el-button
          type="primary"
          size="large"
          :loading="evaluating"
          class="submit-btn"
          @click="submitEvaluate"
        >
          生成评估
        </el-button>
      </div>
    </section>

    <!-- ③ 补充说明 -->
    <section class="ph-card">
      <div class="ph-card__header">
        <div>
          <h2 class="text-base font-semibold text-slate-900">还有什么想告诉医生的？</h2>
          <p class="text-xs text-slate-500">可以不填。</p>
        </div>
      </div>
      <div class="ph-card__body">
        <el-input
          v-model="freeText"
          type="textarea"
          :rows="3"
          maxlength="300"
          show-word-limit
          placeholder="比如：今天早上有点恶心，但没吐。"
        />
      </div>
    </section>

    <!-- ④ 结论 -->
    <transition name="result">
      <section v-if="result" class="ph-card ph-card--float result-card" :class="`result-card--${result.riskLevel}`">
        <div class="ph-card__body">
          <div class="flex items-start gap-3">
            <div class="result-icon">
              <el-icon class="text-[20px]">
                <component :is="riskIcon" />
              </el-icon>
            </div>
            <div class="flex-1">
              <div class="flex flex-wrap items-center gap-2">
                <h2 class="text-lg font-semibold text-slate-900">{{ riskTitle }}</h2>
                <span class="ph-tag num">耗时 {{ result.latencyMs }} ms</span>
              </div>
              <p class="mt-2 text-sm leading-relaxed text-slate-700">
                {{ result.patientReply }}
              </p>
            </div>
          </div>

          <el-divider class="!my-4" />

          <div class="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div v-for="col in handoffColumns" :key="col.key" class="handoff-col">
              <h4 class="mb-1 text-xs font-semibold text-slate-500">{{ col.title }}</h4>
              <ul v-if="col.items.length" class="space-y-1">
                <li
                  v-for="(item, i) in col.items"
                  :key="i"
                  class="text-[13px] leading-relaxed text-slate-700"
                >
                  · {{ item }}
                </li>
              </ul>
              <p v-else class="text-[13px] text-slate-400">无</p>
            </div>
          </div>

          <p class="mt-4 text-xs text-slate-400">
            以上为健康参考，不替代医生面诊。
          </p>
        </div>
        <div class="ph-card__footer">
          <el-button @click="resetAll">重新排查</el-button>
          <el-button type="primary" @click="goReport">查看完整报告</el-button>
        </div>
      </section>
    </transition>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import {
  FirstAidKit,
  Microphone,
  Mute,
  CircleCheck,
  Warning,
  CircleClose,
  QuestionFilled,
} from "@element-plus/icons-vue";
import { useEmit, useHostProps } from "../shared/useHost";
import type {
  CardAnswer,
  ProcedurePreset,
  TriageEvaluateResult,
} from "../../services/apiContract";

interface TriageHostProps {
  presets: ProcedurePreset[];
  /** 由宿主注入的评估函数；为 null 时使用本地规则兜底 */
  evaluate: ((args: {
    presetId: string;
    cards: Array<{ id: string; shortLabel: string; question: string; severityHint: string; answer: CardAnswer }>;
    freeText: string;
  }) => Promise<TriageEvaluateResult>) | null;
  /** 宿主开启的语音合成；null 时退化为浏览器 SpeechSynthesis */
  speak?: ((text: string) => Promise<void> | void) | null;
}

const props = defineProps<TriageHostProps>();
const emit = useEmit();
const hostProps = useHostProps<TriageHostProps>();

const presets = computed<ProcedurePreset[]>(() => hostProps.presets ?? []);
const selectedPresetId = ref<string>("");
const answers = ref<Record<string, CardAnswer>>({});
const freeText = ref("");
const evaluating = ref(false);
const result = ref<TriageEvaluateResult | null>(null);
const speakingIndex = ref<number>(-1);
const voiceOn = ref(false);

const ANSWER_OPTIONS: Array<{ value: CardAnswer; label: string }> = [
  { value: "yes", label: "有" },
  { value: "no", label: "无" },
  { value: "unmeasured", label: "没测" },
  { value: "unclear", label: "没注意" },
];

const ttsSupported =
  typeof window !== "undefined" && "speechSynthesis" in window;

const activePreset = computed<ProcedurePreset | undefined>(() =>
  presets.value.find((p) => p.id === selectedPresetId.value)
);

const cards = computed(() => activePreset.value?.cards ?? []);

const answeredCount = computed(
  () => cards.value.filter((c) => !!answers.value[c.id]).length
);
const unansweredCount = computed(() => cards.value.length - answeredCount.value);

const handoffColumns = computed(() => {
  const h = result.value?.handoff;
  return [
    { key: "pos", title: "确认存在的异常", items: h?.confirmedPositive ?? [] },
    { key: "neg", title: "明确否认的情况", items: h?.confirmedNegative ?? [] },
    { key: "gap", title: "未测量 / 无法线上判断", items: h?.unassessedOrMissing ?? [] },
    { key: "imp", title: "综合判断", items: h?.clinicalImpression ? [h.clinicalImpression] : [] },
  ];
});

const riskTitle = computed(() => {
  switch (result.value?.riskLevel) {
    case "red":
      return "请立即就医";
    case "yellow":
      return "建议尽快联系医生";
    case "green":
      return "恢复情况良好";
    default:
      return "信息还不完整";
  }
});

const riskIcon = computed(() => {
  switch (result.value?.riskLevel) {
    case "red":
      return CircleClose;
    case "yellow":
      return Warning;
    case "green":
      return CircleCheck;
    default:
      return QuestionFilled;
  }
});

/* 首次有预设时自动选中，并清空旧答案 */
watch(
  presets,
  (list) => {
    if (!list.length) return;
    if (!list.some((p) => p.id === selectedPresetId.value)) {
      selectedPresetId.value = list[0].id;
    }
  },
  { immediate: true }
);

watch(selectedPresetId, () => {
  answers.value = {};
  result.value = null;
  stopSpeaking();
});

function pickAnswer(cardId: string, value: CardAnswer) {
  answers.value = { ...answers.value, [cardId]: value };
  // 用户一有动作就打断语音，避免继续朗读干扰
  stopSpeaking();
}

function focusCard(idx: number) {
  if (!voiceOn.value) return;
  speakCard(idx);
}

/* ---------------- 语音导读 ---------------- */
let browserUtter: SpeechSynthesisUtterance | null = null;

function stopSpeaking() {
  speakingIndex.value = -1;
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

async function speakCard(idx: number) {
  const card = cards.value[idx];
  if (!card) return;
  stopSpeaking();
  speakingIndex.value = idx;

  // 优先走宿主注入的后端 TTS（音质更好），失败再退浏览器合成
  try {
    if (hostProps.speak) {
      await hostProps.speak(card.voicePrompt || card.question);
      onSpeakEnd();
      return;
    }
  } catch {
    /* 落到浏览器兜底 */
  }

  if (!ttsSupported) {
    onSpeakEnd();
    return;
  }
  const utter = new SpeechSynthesisUtterance(card.voicePrompt || card.question);
  utter.lang = "zh-CN";
  utter.rate = 0.95;
  utter.onend = onSpeakEnd;
  utter.onerror = onSpeakEnd;
  browserUtter = utter;
  window.speechSynthesis.speak(utter);
}

function onSpeakEnd() {
  const next = speakingIndex.value + 1;
  if (!voiceOn.value || next >= cards.value.length) {
    speakingIndex.value = -1;
    return;
  }
  // 已作答的卡片跳过
  if (answers.value[cards.value[next].id]) {
    speakingIndex.value = next;
    onSpeakEnd();
    return;
  }
  speakCard(next);
}

function toggleVoice() {
  voiceOn.value = !voiceOn.value;
  if (voiceOn.value) {
    speakCard(0);
  } else {
    stopSpeaking();
  }
}

onBeforeUnmount(() => {
  stopSpeaking();
  browserUtter = null;
});

/* ---------------- 提交评估 ---------------- */
async function submitEvaluate() {
  if (!activePreset.value || evaluating.value) return;
  stopSpeaking();
  evaluating.value = true;
  try {
    const payload = cards.value
      .filter((c) => answers.value[c.id])
      .map((c) => ({
        id: c.id,
        shortLabel: c.shortLabel,
        question: c.question,
        severityHint: c.severityHint,
        answer: answers.value[c.id],
      }));

    let res: TriageEvaluateResult;
    if (hostProps.evaluate) {
      res = await hostProps.evaluate({
        presetId: activePreset.value.id,
        cards: payload,
        freeText: freeText.value,
      });
    } else {
      res = localEvaluate(activePreset.value, payload, freeText.value);
    }
    result.value = res;
    emit({ type: "triage:result", result: res });
  } catch (err) {
    emit({ type: "triage:error", message: String(err) });
  } finally {
    evaluating.value = false;
  }
}

/** 本地规则兜底：后端分诊引擎不可用时保证功能可用（见 docs/02 §7 说明） */
function localEvaluate(
  preset: ProcedurePreset,
  answered: Array<{ shortLabel: string; severityHint: string; answer: CardAnswer }>,
  free: string
): TriageEvaluateResult {
  const t0 = performance.now();
  const pos: string[] = [];
  const neg: string[] = [];
  const gap: string[] = [];
  let red = false;
  let yellow = false;

  for (const c of answered) {
    if (c.answer === "yes") {
      pos.push(`${c.shortLabel}：患者明确勾选「有」`);
      if (c.severityHint === "red_flag") red = true;
      else yellow = true;
    } else if (c.answer === "no") {
      neg.push(`${c.shortLabel}：患者明确勾选「无」`);
    } else if (c.answer === "unmeasured") {
      gap.push(`${c.shortLabel}（未测 / 线上无法查）`);
    } else {
      gap.push(`${c.shortLabel}（患者表示没注意 / 不清楚）`);
    }
  }

  if (/黑便|柏油|呕血|胸痛|喘不上气|呼吸困难|昏厥/.test(free)) {
    red = true;
    pos.push(`自由补充触发高危关键词：「${free}」`);
  } else if (/渗液|发红|隐痛|拉肚子|尿少|发烧/.test(free)) {
    yellow = true;
    pos.push(`自由补充阳性主诉：「${free}」`);
  }

  let riskLevel: TriageEvaluateResult["riskLevel"] = "unknown";
  let todoPriority: TriageEvaluateResult["todoPriority"] = "soon";
  let patientReply = "";
  let clinicalImpression = "";

  if (red) {
    riskLevel = "red";
    todoPriority = "urgent";
    patientReply =
      "您反馈的情况属于需要立刻重视的信号。请拨打 120 或由家人陪同前往急诊，途中保持安静休息。";
    clinicalImpression = `${preset.title}（${preset.stageLabel}）触发高危红旗信号，已标记紧急告警。`;
  } else if (yellow) {
    riskLevel = "yellow";
    todoPriority = "soon";
    patientReply =
      "已为您整理当前情况并同步医生团队，建议尽快联系团队进一步评估。请留意症状是否加重。";
    clinicalImpression = `${preset.title}（${preset.stageLabel}）存在偏离阶段预期的阳性主诉。`;
  } else if (pos.length === 0 && neg.length >= 2) {
    riskLevel = "green";
    todoPriority = "none";
    patientReply = "您目前的恢复情况符合当前阶段预期，请继续按计划随访。";
    clinicalImpression = `${preset.title}（${preset.stageLabel}）核心红旗已明确否认，符合预期恢复轨迹。`;
  } else {
    patientReply =
      "由于部分核心体征尚未测量，建议补测体温或完成上方排查卡片，结果会更准确。";
    clinicalImpression = `${preset.title}（${preset.stageLabel}）关键信息缺口较大，无法排除潜在风险。`;
  }

  return {
    riskLevel,
    todoPriority,
    patientReply,
    handoff: {
      confirmedPositive: pos,
      confirmedNegative: neg,
      unassessedOrMissing: gap,
      clinicalImpression,
    },
    latencyMs: Math.round(performance.now() - t0),
  };
}

function resetAll() {
  answers.value = {};
  result.value = null;
  freeText.value = "";
  stopSpeaking();
}

function goReport() {
  if (!result.value) return;
  emit({ type: "triage:viewReport", result: result.value });
}
</script>

<style scoped>
.triage {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.preset-group {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
/* Element Plus 胶囊按钮组：统一高度与内距，视觉与 React 壳的胶囊导航一致 */
.preset-group :deep(.el-radio-button__inner) {
  height: 40px;
  display: inline-flex;
  align-items: center;
  padding: 0 18px;
  font-size: 14px;
  border-radius: 9999px;
  border: 1px solid rgba(15, 23, 42, 0.1);
  background: #fff;
  color: #475569;
  box-shadow: none;
  transition: all 0.18s ease;
}
.preset-group :deep(.el-radio-button) {
  margin: 0;
}
.preset-group :deep(.el-radio-button:first-child .el-radio-button__inner),
.preset-group :deep(.el-radio-button:last-child .el-radio-button__inner) {
  border-radius: 9999px;
}
.preset-group :deep(.el-radio-button__original-radio:checked + .el-radio-button__inner) {
  background: var(--ph-brand-600);
  border-color: var(--ph-brand-600);
  color: #fff;
  box-shadow: 0 6px 16px -6px rgba(2, 132, 199, 0.55);
}
.preset-group :deep(.el-radio-button__original-radio:checked + .el-radio-button__inner:hover) {
  color: #fff;
}
.preset-group :deep(.el-radio-button__inner:hover) {
  color: var(--ph-brand-600);
  border-color: var(--ph-brand-500);
}
/* Element Plus 的 radio-button 内部仍保留一个原生 input，
   某些版本会显示成小圆点。这里是按钮组，圆点必须隐藏。 */
.preset-group :deep(.el-radio-button__original-radio) {
  position: absolute;
  opacity: 0;
  width: 0;
  height: 0;
  margin: 0;
  pointer-events: none;
}

/* 症状卡片：三段式等高 */
.symptom-card {
  display: flex;
  flex-direction: column;
  padding: 16px;
  border: 1px solid var(--ph-border);
  border-radius: var(--ph-radius-md);
  background: #fff;
  cursor: pointer;
  transition: border-color 0.2s ease, box-shadow 0.2s ease, transform 0.2s ease;
}
.symptom-card:hover {
  border-color: rgba(2, 132, 199, 0.3);
  transform: translateY(-1px);
}
.symptom-card--answered {
  background: #fbfdff;
  border-color: rgba(2, 132, 199, 0.22);
}
.symptom-card--speaking {
  border-color: var(--ph-cyan-500);
  box-shadow: 0 0 0 3px rgba(6, 182, 212, 0.16), 0 12px 28px -8px rgba(6, 182, 212, 0.28);
  animation: ph-pulse-border 1.8s cubic-bezier(0.24, 0, 0.38, 1) infinite;
}
.symptom-card--red.symptom-card--speaking {
  border-color: var(--ph-danger);
  box-shadow: 0 0 0 3px rgba(244, 63, 94, 0.16), 0 12px 28px -8px rgba(244, 63, 94, 0.28);
}

@keyframes ph-pulse-border {
  0%,
  100% {
    outline: 0 solid rgba(6, 182, 212, 0.0);
  }
  50% {
    outline: 3px solid rgba(6, 182, 212, 0.18);
    outline-offset: 2px;
  }
}

/* 44px 触控热区（适老化） */
.answer-btn {
  min-height: 40px;
  padding: 0 8px;
  border: 1px solid var(--ph-border-strong);
  border-radius: 10px;
  background: #fff;
  font-size: 13px;
  color: var(--ph-text-secondary);
  transition: all 0.15s ease;
}
.answer-btn:hover {
  border-color: var(--ph-brand-500);
  color: var(--ph-brand-600);
}
.answer-btn:active {
  transform: scale(0.98);
}
.answer-btn--active {
  border-color: var(--ph-brand-600);
  background: var(--ph-brand-50);
  color: var(--ph-brand-600);
  font-weight: 600;
}

/* 结果卡 */
.result-card--red {
  border-color: rgba(244, 63, 94, 0.3);
}
.result-card--yellow {
  border-color: rgba(245, 158, 11, 0.32);
}
.result-card--green {
  border-color: rgba(16, 185, 129, 0.3);
}
.result-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 12px;
  flex-shrink: 0;
}
.result-card--red .result-icon {
  color: var(--ph-danger);
  background: var(--ph-danger-bg);
}
.result-card--yellow .result-icon {
  color: var(--ph-warning);
  background: var(--ph-warning-bg);
}
.result-card--green .result-icon {
  color: var(--ph-success);
  background: var(--ph-success-bg);
}
.result-card--unknown .result-icon {
  color: var(--ph-neutral);
  background: var(--ph-neutral-bg);
}

.submit-btn {
  min-width: 132px;
  height: 42px;
  border-radius: 9999px;
  font-weight: 600;
}

.handoff-col {
  padding: 12px;
  border-radius: 12px;
  background: var(--ph-surface-muted);
  min-height: 88px;
}

.result-enter-active {
  transition: opacity 0.24s ease, transform 0.24s ease;
}
.result-enter-from {
  opacity: 0;
  transform: translateY(8px);
}
</style>
