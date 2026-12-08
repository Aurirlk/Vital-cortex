/* ============================================================================
 * HTTP 客户端
 *
 * 与原 Vue 端 utils/request.js 保持完全一致的后端契约：
 *  - baseURL: /api/personal-health/v1.0（生产由 nginx 反代）
 *  - 鉴权头：token（不是 Authorization: Bearer）
 *  - 401：先尝试 /auth/refresh 静默续期并重放一次，失败才登出
 *  - 业务错误：{ code, msg, data }，code !== 200 视为失败
 *
 * 相比 axios 的收益：无额外运行时、Tree-shaking 友好、SSE 复用同一套逻辑。
 * ==========================================================================*/

export const API_BASE =
  (import.meta.env.VITE_API_BASE as string | undefined) ??
  "/api/personal-health/v1.0";

const TOKEN_KEY = "token";
const REFRESH_KEY = "refresh_token";

/* 与原项目一致使用 sessionStorage，切换标签页即重新登录 */
const store = {
  get token() {
    return sessionStorage.getItem(TOKEN_KEY);
  },
  set token(v: string | null) {
    if (v) sessionStorage.setItem(TOKEN_KEY, v);
    else sessionStorage.removeItem(TOKEN_KEY);
  },
  get refresh() {
    return sessionStorage.getItem(REFRESH_KEY);
  },
  set refresh(v: string | null) {
    if (v) sessionStorage.setItem(REFRESH_KEY, v);
    else sessionStorage.removeItem(REFRESH_KEY);
  },
  clear() {
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(REFRESH_KEY);
  },
};

export const authStore = store;

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: number
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export interface ApiEnvelope<T> {
  code: number;
  msg: string;
  data: T;
}

type TokenExpiredHandler = () => void;
let onTokenExpired: TokenExpiredHandler = () => {
  window.location.hash = "#/login";
};
export function setTokenExpiredHandler(fn: TokenExpiredHandler) {
  onTokenExpired = fn;
}

/* 并发 401 只触发一次刷新 */
let refreshPromise: Promise<boolean> | null = null;

async function refreshAccessToken(): Promise<boolean> {
  const rt = store.refresh;
  if (!rt) return false;
  try {
    const res = await fetch(`${API_BASE}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken: rt }),
    });
    if (!res.ok) return false;
    const body = (await res.json()) as ApiEnvelope<{ token: string; refreshToken: string }>;
    if (body.code !== 200 || !body.data?.token) return false;
    store.token = body.data.token;
    store.refresh = body.data.refreshToken;
    return true;
  } catch {
    return false;
  }
}

interface RequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  /** 带 multipart 时不设置 Content-Type，交给浏览器 */
  raw?: boolean;
  /** 内部使用：是否已经重试过 */
  _retried?: boolean;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, raw, _retried, headers: extraHeaders, ...rest } = options;

  const headers = new Headers(extraHeaders as HeadersInit | undefined);
  const token = store.token;
  if (token) headers.set("token", token);

  let payload: BodyInit | undefined;
  if (body instanceof FormData || body instanceof Blob) {
    // 交给浏览器自动生成 multipart 边界，禁止手动设置 Content-Type
    payload = body;
  } else if (body instanceof URLSearchParams) {
    if (!headers.has("Content-Type")) {
      headers.set("Content-Type", "application/x-www-form-urlencoded;charset=UTF-8");
    }
    payload = body;
  } else if (body !== undefined) {
    headers.set("Content-Type", "application/json");
    payload = JSON.stringify(body);
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, { ...rest, headers, body: payload });
  } catch (err) {
    throw new ApiError("网络好像不太稳定，请稍后重试", 0);
  }

  if (res.status === 401 && !_retried) {
    const body401 = await res.clone().json().catch(() => ({}) as ApiEnvelope<unknown>);
    // 4011：服务端查不出账号状态，不清 token、不跳登录
    if (body401?.code === 4011) {
      throw new ApiError(body401.msg || "系统繁忙，请稍后重试", 401, 4011);
    }
    // 4010：账号被禁用，刷新也救不回来
    if (body401?.code === 4010) {
      store.clear();
      onTokenExpired();
      throw new ApiError(body401.msg || "账号已被禁用，请联系管理员", 401, 4010);
    }
    if (store.refresh) {
      refreshPromise ??= refreshAccessToken().finally(() => {
        refreshPromise = null;
      });
      const renewed = await refreshPromise;
      if (renewed) {
        return request<T>(path, { ...options, _retried: true });
      }
    }
    store.clear();
    onTokenExpired();
    throw new ApiError("登录状态已失效，请重新登录", 401);
  }

  if (res.status === 403) {
    const b = await res.json().catch(() => ({}) as ApiEnvelope<unknown>);
    throw new ApiError(b?.msg || "无权访问该功能", 403);
  }

  if (raw) {
    if (!res.ok) throw new ApiError(`请求失败（${res.status}）`, res.status);
    return (await res.blob()) as unknown as T;
  }

  if (!res.ok) {
    throw new ApiError(`请求失败（${res.status}）`, res.status);
  }

  const json = (await res.json()) as ApiEnvelope<T>;
  if (json.code !== undefined && json.code !== 200) {
    throw new ApiError(json.msg || "请求失败", res.status, json.code);
  }
  return json.data;
}

export const http = {
  get: <T>(path: string, options?: RequestOptions) =>
    request<T>(path, { ...options, method: "GET" }),
  post: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>(path, { ...options, method: "POST", body }),
  put: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>(path, { ...options, method: "PUT", body }),
  del: <T>(path: string, options?: RequestOptions) =>
    request<T>(path, { ...options, method: "DELETE" }),
  /** 直接拿原始 Response，供 SSE / blob 场景使用 */
  raw: (path: string, init: RequestInit) => {
    const headers = new Headers(init.headers);
    const token = store.token;
    if (token) headers.set("token", token);
    return fetch(`${API_BASE}${path}`, { ...init, headers });
  },
};
