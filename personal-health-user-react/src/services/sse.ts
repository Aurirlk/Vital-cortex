/* ============================================================================
 * SSE 流式客户端
 *
 * 后端帧格式（与 AiAnalysis.vue 实现一致）：
 *   event: answer_chunk
 *   data: {"content":"..."}
 *   （空行）
 *
 * 事件类型：
 *   answer_chunk  —— 正文增量
 *   answer_done   —— 结束，携带 conversationId
 *   error         —— 错误
 *
 * 时延治理：帧到达即回调，不做整体缓冲；UI 侧再用 rAF 合批渲染。
 * ==========================================================================*/

import { http } from "./http";

export interface SseHandlers {
  onChunk?: (content: string) => void;
  onDone?: (info: { conversationId?: number }) => void;
  onError?: (message: string) => void;
  signal?: AbortSignal;
}

function parseFrame(frame: string): { event: string; data: string } | null {
  let event = "message";
  const dataLines: string[] = [];
  for (const line of frame.split("\n")) {
    if (line.startsWith("event:")) event = line.slice(6).trim();
    else if (line.startsWith("data:")) dataLines.push(line.slice(5).replace(/^ /, ""));
  }
  if (!dataLines.length) return null;
  return { event, data: dataLines.join("\n") };
}

export async function streamChat(
  path: string,
  body: unknown,
  handlers: SseHandlers
): Promise<void> {
  let res: Response;
  try {
    res = await http.raw(path, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
      body: JSON.stringify(body),
      signal: handlers.signal,
    });
  } catch (err) {
    // 主动中止不是错误：直接结束，不回调 onError
    if ((err as Error).name === "AbortError") return;
    handlers.onError?.((err as Error).message || "网络异常，请稍后重试");
    return;
  }

  if (!res.ok || !res.body) {
    handlers.onError?.(`连接失败（${res.status}）`);
    return;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      // 兼容 \n\n 与 \r\n\r\n
      let idx: number;
      while ((idx = buffer.search(/\r?\n\r?\n/)) >= 0) {
        const match = buffer.slice(idx).match(/^\r?\n\r?\n/)!;
        const frame = buffer.slice(0, idx);
        buffer = buffer.slice(idx + match[0].length);

        const parsed = parseFrame(frame);
        if (!parsed) continue;

        if (parsed.event === "answer_chunk") {
          try {
            const d = JSON.parse(parsed.data) as { content?: string };
            if (d.content) handlers.onChunk?.(d.content);
          } catch {
            handlers.onChunk?.(parsed.data);
          }
        } else if (parsed.event === "answer_done") {
          let conversationId: number | undefined;
          try {
            const d = JSON.parse(parsed.data) as { conversationId?: number | string };
            if (d.conversationId) conversationId = Number(d.conversationId);
          } catch {
            /* 忽略非 JSON */
          }
          handlers.onDone?.({ conversationId });
        } else if (parsed.event === "error") {
          let msg = parsed.data;
          try {
            msg = (JSON.parse(parsed.data) as { message?: string }).message ?? msg;
          } catch {
            /* 纯文本 */
          }
          handlers.onError?.(msg);
        }
      }
    }
  } catch (err) {
    if ((err as Error).name !== "AbortError") {
      handlers.onError?.((err as Error).message || "流式连接中断");
    }
  } finally {
    reader.releaseLock();
  }
}
