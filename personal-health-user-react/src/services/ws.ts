import type { WsEvent } from "./apiContract";
import { API_BASE, authStore } from "./http";
import { healthApi } from "./healthApi";

const listeners = new Set<(message: WsEvent) => void>();
let socket: WebSocket | undefined;
let generation = 0;
let fetching = false;
let active = false;
let wait = 5000;
let retry: ReturnType<typeof setTimeout> | undefined;
let heartbeat: ReturnType<typeof setInterval> | undefined;

export function websocketUrl(base = import.meta.env.VITE_WS_BASE || API_BASE, origin = location.origin) {
  const url = new URL(base, origin);
  if (url.protocol === "https:") url.protocol = "wss:";
  else if (url.protocol === "http:") url.protocol = "ws:";
  if (url.protocol !== "ws:" && url.protocol !== "wss:") throw new Error("WebSocket 地址无效");
  url.pathname = url.pathname.replace(/\/$/, "") + "/ws/notification";
  url.search = "";
  url.hash = "";
  return url.toString();
}

function ping() {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: "heartbeat" }));
}

function scheduleRetry() {
  if (!active || !authStore.token || retry !== undefined) return;
  retry = setTimeout(() => { retry = undefined; void connect(); }, wait);
  wait = Math.min(wait * 2, 60000);
}

async function connect() {
  if (!active || !authStore.token || fetching || socket) return;
  fetching = true;
  const connection = generation;
  try {
    const { ticket } = await healthApi.getWsTicket();
    if (!active || connection !== generation || !authStore.token) return;
    if (!ticket) throw new Error("缺少连接票据");
    const ws = new WebSocket(websocketUrl(), [`ws-ticket.${ticket}`]);
    socket = ws;
    ws.onopen = () => {
      if (socket !== ws) return;
      wait = 5000;
      heartbeat = setInterval(ping, 25000);
    };
    ws.onmessage = (event) => {
      if (socket !== ws || typeof event.data !== "string") return;
      let message: WsEvent;
      try { message = JSON.parse(event.data); }
      catch { return; }
      if (message && typeof message === "object" && message.type !== "heartbeat") {
        listeners.forEach((listener) => listener(message));
      }
    };
    ws.onclose = () => {
      if (socket !== ws) return;
      socket = undefined;
      clearInterval(heartbeat);
      heartbeat = undefined;
      scheduleRetry();
    };
    ws.onerror = () => ws.close();
  } catch {
    if (connection === generation) scheduleRetry();
  } finally {
    if (connection === generation) fetching = false;
  }
}

function onVisibilityChange() {
  if (document.visibilityState !== "visible") return;
  if (socket?.readyState === WebSocket.OPEN) ping();
  else {
    clearTimeout(retry);
    retry = undefined;
    void connect();
  }
}

export function connectWs() {
  if (active) return;
  active = true;
  document.addEventListener("visibilitychange", onVisibilityChange);
  void connect();
}

export function closeWs() {
  active = false;
  generation++;
  fetching = false;
  clearTimeout(retry);
  clearInterval(heartbeat);
  retry = heartbeat = undefined;
  const previous = socket;
  socket = undefined;
  previous?.close();
  wait = 5000;
  document.removeEventListener("visibilitychange", onVisibilityChange);
}

export function addWsListener(listener: (message: WsEvent) => void) { listeners.add(listener); }
export function removeWsListener(listener: (message: WsEvent) => void) { listeners.delete(listener); }

export function notificationRoute(link: string) {
  const routes: Record<string, string> = {
    "/user/appointment": "/followup?tab=appointments",
    "/user/mall": "/mall",
    "/user/ai-analysis": "/chat",
  };
  return Object.hasOwn(routes, link) ? routes[link] : "/messages";
}
