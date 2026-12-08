import { describe, it, expect, beforeEach, vi } from "vitest";
import { installFetchMock, enqueue, lastCall, getHeader, calls } from "../helpers/fetchMock";
import { streamChat } from "../../src/services/sse";
import { authStore } from "../../src/services/http";

/**
 * 构造一个可控的 SSE 流：把给定帧按 chunk 分片推送
 */
function sseResponse(frames: string[], chunkSize = 40): Response {
  const text = frames.join("\n\n") + "\n\n";
  const bytes = new TextEncoder().encode(text);

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (let i = 0; i < bytes.length; i += chunkSize) {
        controller.enqueue(bytes.slice(i, i + chunkSize));
      }
      controller.close();
    },
  });

  return new Response(stream, {
    status: 200,
    headers: { "Content-Type": "text/event-stream" },
  });
}

function stubSse(frames: string[], chunkSize = 40) {
  const fn = vi.fn(async (input: unknown, init?: RequestInit) => {
    calls.push({
      url: typeof input === "string" ? input : String(input),
      init: init ?? {},
      body: init?.body,
    });
    return sseResponse(frames, chunkSize);
  });
  vi.stubGlobal("fetch", fn);
}

describe("AI-01 流式端点契约", () => {
  beforeEach(() => {
    installFetchMock();
    authStore.clear();
  });

  it("AI-01 请求方法与鉴权头正确", async () => {
    authStore.token = "jwt-sse";
    stubSse([
      'event: answer_chunk\ndata: {"content":"你好"}',
      'event: answer_done\ndata: {"conversationId":12}',
    ]);

    await streamChat("/ai/chat/stream", { message: "hi" }, {});

    const call = lastCall();
    expect(call.url).toContain("/ai/chat/stream");
    expect(call.init.method).toBe("POST");
    expect(getHeader(call, "token")).toBe("jwt-sse");
    expect(getHeader(call, "Accept")).toContain("text/event-stream");
  });
});

describe("AI-02 SSE 帧解析", () => {
  it("answer_chunk 拼接为完整正文", async () => {
    const chunks: string[] = [];
    stubSse([
      'event: answer_chunk\ndata: {"content":"您好，"}',
      'event: answer_chunk\ndata: {"content":"我是助手"}',
      'event: answer_done\ndata: {"conversationId":9}',
    ]);

    await streamChat("/ai/chat/stream", {}, { onChunk: (c) => chunks.push(c) });
    expect(chunks.join("")).toBe("您好，我是助手");
  });

  it("answer_done 携带 conversationId", async () => {
    let doneId: number | undefined;
    stubSse(['event: answer_done\ndata: {"conversationId":77}']);

    await streamChat("/ai/chat/stream", {}, { onDone: (d) => (doneId = d.conversationId) });
    expect(doneId).toBe(77);
  });

  it("AI-04 帧跨 chunk 到达仍能正确拼装", async () => {
    const chunks: string[] = [];
    // chunkSize 很小，强制单帧被切碎
    stubSse(
      ['event: answer_chunk\ndata: {"content":"跨包内容"}', 'event: answer_done\ndata: {}'],
      7
    );

    await streamChat("/ai/chat/stream", {}, { onChunk: (c) => chunks.push(c) });
    expect(chunks.join("")).toBe("跨包内容");
  });

  it("AI-03 error 帧触发 onError 而非抛异常", async () => {
    let errMsg = "";
    stubSse(['event: error\ndata: {"message":"模型超时"}']);

    await expect(
      streamChat("/ai/chat/stream", {}, { onError: (m) => (errMsg = m) })
    ).resolves.toBeUndefined();
    expect(errMsg).toBe("模型超时");
  });
});

describe("AI-05 中止", () => {
  it("已中止的信号不会回调 onChunk", async () => {
    const controller = new AbortController();
    const chunks: string[] = [];
    controller.abort();

    // 模拟浏览器：信号已中止时 fetch 立即 reject AbortError
    const fn = vi.fn(async () => {
      throw Object.assign(new Error("aborted"), { name: "AbortError" });
    });
    vi.stubGlobal("fetch", fn);

    await streamChat("/ai/chat/stream", {}, {
      signal: controller.signal,
      onChunk: (c) => chunks.push(c),
    });

    expect(fn).toHaveBeenCalled();
    expect(chunks).toEqual([]);
  });
});

describe("V. 语音", () => {
  beforeEach(() => {
    installFetchMock();
    authStore.clear();
  });

  it("V-01/V-02 TTS 走表单编码并按 blob 返回", async () => {
    enqueue({ isBlob: true, body: undefined });
    const { healthApi } = await import("../../src/services/healthApi");

    const blob = await healthApi.synthesize("您好");
    // jsdom 下 Response.blob() 返回的是 Node/undici 的 Blob，与 jsdom 全局 Blob 不同 realm，
    // 用 instanceof 会误判；这里断言可观察属性。
    expect(blob.size).toBeGreaterThan(0);
    expect(blob.type).toBe("audio/mpeg");

    const call = lastCall();
    expect(call.url).toContain("/voice/tts");
    expect(getHeader(call, "Content-Type")).toContain("application/x-www-form-urlencoded");
    expect(call.init.body?.toString() ?? "").toContain("text=");
  });
});
