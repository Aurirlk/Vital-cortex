import React, { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { VueIsland } from "../bridge/VueIsland";
import { useHealthData } from "../context/HealthDataContext";
import { healthApi } from "../services/healthApi";
import { TAB_ROUTES } from "../router";

/**
 * AI 智诊页 —— Vue 3 + Element Plus 岛
 *
 * 宿主职责：
 *  1. 提供 presets（后端/内置）；
 *  2. 提供 evaluate 回调（远程分诊引擎 → 失败时由岛内本地规则兜底）；
 *  3. 提供 speak 回调（后端 TTS，失败时岛内退浏览器 SpeechSynthesis）；
 *  4. 接收 triage:result / triage:viewReport 事件。
 */
export const TriagePage: React.FC = () => {
  const { presets } = useHealthData();
  const navigate = useNavigate();

  const evaluate = useCallback(
    async (args: {
      presetId: string;
      cards: Array<{
        id: string;
        shortLabel: string;
        question: string;
        severityHint: string;
        answer: string;
      }>;
      freeText: string;
    }) => {
      // 抛出异常时，Vue 岛会自动回落到本地规则，保证功能不断线
      return healthApi.evaluateTriage({
        presetId: args.presetId,
        cards: args.cards as never,
        freeText: args.freeText,
      });
    },
    []
  );

  const speak = useCallback(async (text: string) => {
    // 后端 TTS 返回 mp3 blob；失败则抛出让岛内退化为浏览器合成
    const blob = await healthApi.synthesize(text);
    const url = URL.createObjectURL(blob);
    try {
      await new Promise<void>((resolve, reject) => {
        const audio = new Audio(url);
        audio.onended = () => resolve();
        audio.onerror = () => reject(new Error("audio error"));
        void audio.play();
      });
    } finally {
      URL.revokeObjectURL(url);
    }
  }, []);

  const onEvent = useCallback(
    (payload: unknown) => {
      const evt = payload as { type?: string };
      if (evt?.type === "triage:viewReport") {
        navigate(TAB_ROUTES.analytics);
      }
    },
    [navigate]
  );

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-[22px] font-semibold tracking-tight text-slate-900">AI 智诊</h1>
        <p className="mt-1 text-sm text-slate-500">
          选择您的恢复阶段，跟随语音逐项确认，30 秒完成一次结构化排查。
        </p>
      </header>

      <VueIsland
        name="triage"
        minHeight={520}
        props={{ presets: presets.data, evaluate, speak }}
        onEvent={onEvent}
      />
    </div>
  );
};
