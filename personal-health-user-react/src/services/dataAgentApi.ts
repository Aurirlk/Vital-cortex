import type { DataAgentResult, DataAgentStep } from "./apiContract";
import { http } from "./http";

export interface DataAgentRequest {
  question: string;
  enableReport: boolean;
  sessionId?: string;
}

export function upsertStep(steps: DataAgentStep[], next: DataAgentStep) {
  return [...steps.filter((step) => step.step !== next.step), next].sort((a, b) => a.order - b.order);
}

interface StreamOptions {
  signal: AbortSignal;
  onStep: (step: DataAgentStep) => void;
}

export async function streamDataAgent(request: DataAgentRequest, options: StreamOptions): Promise<DataAgentResult> {
  const { question, enableReport, sessionId } = request;
  const response = await http.raw("/user/data-agent/query/stream", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
    body: JSON.stringify({ question, enableReport, sessionId }),
    signal: options.signal,
  });
  if (response.status === 401) throw new Error("登录已失效，请重新登录");
  if (!response.ok || !response.body) throw new Error(`连接失败（${response.status}）`);
  if (!response.headers.get("content-type")?.includes("text/event-stream")) throw new Error("服务端未返回数据查询流");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  function handle(frame: string): DataAgentResult | undefined {
    let type = "";
    const lines: string[] = [];
    for (const line of frame.split(/\r?\n/)) {
      if (line.startsWith("event:")) type = line.slice(6).trim();
      if (line.startsWith("data:")) lines.push(line.slice(5).replace(/^ /, ""));
    }
    if (!lines.length || !["step", "result", "error"].includes(type)) return;
    const payload = JSON.parse(lines.join("\n"));
    if (type === "error") throw new Error(payload.message || "数据查询失败");
    if (type === "step") options.onStep(payload as DataAgentStep);
    if (type === "result" && typeof payload.success === "boolean") return payload as DataAgentResult;
  }

  try {
    while (true) {
      const { value, done } = await reader.read();
      buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });
      let delimiter: RegExpExecArray | null;
      while ((delimiter = /\r?\n\r?\n/.exec(buffer))) {
        const frame = buffer.slice(0, delimiter.index);
        buffer = buffer.slice(delimiter.index + delimiter[0].length);
        const result = handle(frame);
        if (result) return result;
      }
      if (done) break;
    }
    const result = handle(buffer);
    if (result) return result;
    throw new Error("数据查询提前中断，未收到结果");
  } finally {
    void reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
