import { vi } from "vitest";

/**
 * 可编程的 fetch mock：
 *  - 记录每次调用的 url / init / body
 *  - 按预设队列返回响应
 *  - resetFetch() 清空状态并重新安装，保证用例之间完全隔离
 */

export interface RecordedCall {
  url: string;
  init: RequestInit;
  body: unknown;
}

export const calls: RecordedCall[] = [];
let queue: Array<CannedResponse> = [];

interface CannedResponse {
  status?: number;
  body?: unknown;
  isBlob?: boolean;
}

export function enqueue(...responses: CannedResponse[]) {
  queue.push(...responses);
}

function resolveUrl(input: unknown): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.toString();
  if (input && typeof input === "object" && "url" in input) {
    return String((input as { url: unknown }).url);
  }
  return String(input);
}

function makeResponse(canned: CannedResponse): Response {
  const status = canned.status ?? 200;
  if (canned.isBlob) {
    return new Response(new Blob(["mp3-bytes"], { type: "audio/mpeg" }), {
      status,
      headers: { "Content-Type": "audio/mpeg" },
    });
  }
  return new Response(JSON.stringify(canned.body ?? {}), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** 安装 mock：每次调用都重新挂载，避免用例间互相污染 */
export function installFetchMock() {
  calls.length = 0;
  queue = [];
  const fn = vi.fn(async (input: unknown, init?: RequestInit) => {
    const url = resolveUrl(input);
    let body: unknown = init?.body;
    if (typeof body === "string") {
      try {
        body = JSON.parse(body);
      } catch {
        /* 保留原始字符串（表单编码等） */
      }
    }
    calls.push({ url, init: init ?? {}, body });

    const canned = queue.shift();
    if (!canned) {
      throw new Error(`[test] 未预设响应: ${url}`);
    }
    return makeResponse(canned);
  });
  vi.stubGlobal("fetch", fn);
  return fn;
}

export function lastCall(): RecordedCall {
  const c = calls[calls.length - 1];
  if (!c) throw new Error("没有任何 fetch 调用");
  return c;
}

export function getHeader(call: RecordedCall, name: string): string | null {
  const h = call.init.headers;
  if (h instanceof Headers) return h.get(name);
  if (Array.isArray(h)) {
    const hit = h.find(([k]) => k.toLowerCase() === name.toLowerCase());
    return hit ? hit[1] : null;
  }
  if (h && typeof h === "object") {
    const key = Object.keys(h).find((k) => k.toLowerCase() === name.toLowerCase());
    return key ? String((h as Record<string, string>)[key]) : null;
  }
  return null;
}
