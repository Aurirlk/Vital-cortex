import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { authStore } from "../../src/services/http";
import { healthApi } from "../../src/services/healthApi";
import { addWsListener, closeWs, connectWs, removeWsListener } from "../../src/services/ws";

class TestSocket {
  static OPEN = 1;
  static instances: TestSocket[] = [];
  readyState = 0;
  onopen?: () => void;
  onmessage?: (event: { data: string }) => void;
  onclose?: () => void;
  onerror?: () => void;
  send = vi.fn();
  close = vi.fn(() => {
    this.readyState = 3;
    this.onclose?.();
  });
  constructor(public url: string, public protocols: string[]) {
    TestSocket.instances.push(this);
  }
  open() { this.readyState = TestSocket.OPEN; this.onopen?.(); }
  message(message: unknown) { this.onmessage?.({ data: JSON.stringify(message) }); }
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("WebSocket", TestSocket);
  authStore.token = "local-test";
  TestSocket.instances = [];
});

afterEach(() => {
  closeWs();
  authStore.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("重复连线共用同一次取票，心跳不刷新消息，关闭后清除计时器", async () => {
  let issue!: (value: { ticket: string; expiresIn: number }) => void;
  const ticket = vi.spyOn(healthApi, "getWsTicket").mockReturnValue(new Promise((resolve) => { issue = resolve; }));
  const listener = vi.fn();
  addWsListener(listener);
  connectWs();
  connectWs();
  expect(ticket).toHaveBeenCalledTimes(1);
  expect(TestSocket.instances).toHaveLength(0);
  issue({ ticket: "test-ticket", expiresIn: 30 });
  await vi.advanceTimersByTimeAsync(0);
  const [ws] = TestSocket.instances;
  expect(ws.protocols).toEqual(["ws-ticket.test-ticket"]);
  expect(ws.url).not.toContain("test-ticket");
  ws.open();
  await vi.advanceTimersByTimeAsync(25000);
  expect(ws.send).toHaveBeenCalledWith('{"type":"heartbeat"}');
  ws.message({ type: "heartbeat" });
  expect(listener).not.toHaveBeenCalled();
  ws.message({ type: "notice", id: 1 });
  expect(listener).toHaveBeenCalledOnce();
  removeWsListener(listener);
  closeWs();
  await vi.advanceTimersByTimeAsync(60000);
  expect(ws.close).toHaveBeenCalledOnce();
  expect(ws.send).toHaveBeenCalledOnce();
});

it("取票失败后退避，重连时每条连接重新取票", async () => {
  const issue = vi.spyOn(healthApi, "getWsTicket")
    .mockRejectedValueOnce(new Error("断网"))
    .mockResolvedValueOnce({ ticket: "first", expiresIn: 30 })
    .mockResolvedValueOnce({ ticket: "second", expiresIn: 30 });
  connectWs();
  await vi.advanceTimersByTimeAsync(4999);
  expect(issue).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(1);
  const [ws] = TestSocket.instances;
  expect(ws.protocols).toEqual(["ws-ticket.first"]);
  ws.open();
  ws.close();
  await vi.advanceTimersByTimeAsync(5000);
  expect(issue).toHaveBeenCalledTimes(3);
  expect(TestSocket.instances[1].protocols).toEqual(["ws-ticket.second"]);
});

it("退出时作废未返回的票据", async () => {
  let issue!: (value: { ticket: string; expiresIn: number }) => void;
  vi.spyOn(healthApi, "getWsTicket").mockReturnValue(new Promise((resolve) => { issue = resolve; }));
  connectWs();
  closeWs();
  issue({ ticket: "expired-session", expiresIn: 30 });
  await vi.advanceTimersByTimeAsync(0);
  expect(TestSocket.instances).toHaveLength(0);
});
