import { beforeEach, describe, expect, it, vi } from "vitest";
import { healthApi } from "../../src/services/healthApi";
import { authStore } from "../../src/services/http";
import { streamDataAgent, upsertStep } from "../../src/services/dataAgentApi";
import { notificationRoute, websocketUrl } from "../../src/services/ws";
import { expandPriceBounds } from "../../src/pages/MallPanel";
import { hasAvailability } from "../../src/pages/AppointmentPanel";
import { coverUrl } from "../../src/pages/NewsPanels";
import { calls, enqueue, getHeader, installFetchMock, lastCall } from "../helpers/fetchMock";

type Endpoint = [string, string, () => Promise<unknown>, unknown?, unknown?];
const address = { receiverName: "甲", receiverPhone: "123", province: "省", city: "市", district: "区", detailAddress: "地址" };
const endpoints: Endpoint[] = [
  ["GET", "/appointment/departments", healthApi.getDepartments, undefined, [{ id: 3, name: "内科" }]],
  ["GET", "/appointment/doctors?departmentId=3", () => healthApi.getDoctors(3)],
  ["POST", "/appointment/query", healthApi.getMyAppointments, {}],
  ["GET", "/appointment/schedules?doctorId=2&date=2026-12-08", () => healthApi.getSchedules(2, "2026-12-08")],
  ["POST", "/appointment/book", () => healthApi.bookAppointment(3, "症状描述"), { scheduleId: 3, symptomDescription: "症状描述" }],
  ["POST", "/appointment/cancel/9", () => healthApi.cancelAppointment(9)],
  ["GET", "/quiz/exam/list", healthApi.getExams],
  ["GET", "/quiz/exam/8", () => healthApi.getExam(8), undefined, { id: 8, durationMinutes: 3 }],
  ["GET", "/quiz/records", healthApi.getQuizRecords, undefined, [{ id: 9, score: 24, correctCount: 3 }]],
  ["POST", "/quiz/start/8", () => healthApi.startExam(8), undefined, { id: 9 }],
  ["POST", "/quiz/submit/9", () => healthApi.submitExam(9, [{ questionId: 1, answer: "A,B" }]), [{ questionId: 1, answer: "A,B" }]],
  ["GET", "/mall/categories", healthApi.getMallCategories],
  ["POST", "/mall/product/query", () => healthApi.getMallProducts({ minPrice: 10, maxPrice: 20 }), { minPrice: 10, maxPrice: 20 }],
  ["GET", "/mall/cart/list", healthApi.getCart],
  ["POST", "/mall/cart/add?productId=9&quantity=1", () => healthApi.addToCart(9, 1)],
  ["PUT", "/mall/cart/update?id=9&quantity=3", () => healthApi.updateCart(9, 3)],
  ["DELETE", "/mall/cart/9", () => healthApi.deleteCartItem(9)],
  ["GET", "/mall/address/list", healthApi.getMallAddresses],
  ["POST", "/mall/address/save", () => healthApi.addMallAddress(address), address],
  ["POST", "/mall/order/create?addressId=7", () => healthApi.createMallOrder(7)],
  ["POST", "/mall/order/pay/9", () => healthApi.payMallOrder(9)],
  ["GET", "/mall/order/my", healthApi.getMallOrders],
  ["POST", "/news/query", () => healthApi.getNews({ current: 1 }), { current: 1 }],
  ["POST", "/news-save/queryUser", healthApi.getMySavedNews, {}],
  ["POST", "/news-save/operation", () => healthApi.toggleNewsSave(5), { newsId: 5 }],
  ["GET", "/message/types", healthApi.getMessageTypes],
  ["POST", "/message/query", () => healthApi.getMessages({ current: 1, size: 12 }), { current: 1, size: 12 }],
  ["PUT", "/message/clearMessage", healthApi.clearMessages],
  ["POST", "/notification/read/3", () => healthApi.readNotification(3)],
  ["POST", "/notification/readAll", healthApi.readAllNotifications],
  ["GET", "/notification/unread", healthApi.getUnreadCount, undefined, 0],
  ["GET", "/ws/ticket", healthApi.getWsTicket, undefined, { ticket: "test-ticket", expiresIn: 30 }],
  ["GET", "/user/data-agent/presets", healthApi.getDataAgentPresets],
  ["GET", "/user/data-agent/sessions", healthApi.getDataAgentSessions],
  ["GET", "/user/data-agent/sessions/8/messages", () => healthApi.getDataAgentMessages("8")],
  ["PUT", "/user/data-agent/sessions/8/rename?title=A%26B", () => healthApi.renameDataAgentSession("8", "A&B")],
  ["DELETE", "/user/data-agent/sessions/8", () => healthApi.deleteDataAgentSession("8")],
  ["DELETE", "/user/data-agent/sessions", healthApi.clearDataAgentSessions],
];

beforeEach(() => {
  installFetchMock();
  authStore.token = "test-jwt";
});

describe("T1–T6 请求契约", () => {
  it.each(endpoints)("%s %s", async (method, path, run, body, data = []) => {
    enqueue({ body: { code: 200, data } });
    expect(await run()).toEqual(data);
    expect(lastCall().url.endsWith(path)).toBe(true);
    expect(lastCall().init.method).toBe(method);
    expect(lastCall().body).toEqual(body);
    expect(getHeader(lastCall(), "token")).toBe("test-jwt");
  });

  it("停诊或满号都不能选择", () => {
    const slot = { id: 1, doctorId: 2, scheduleDate: "2026-12-08", timeSlot: "morning", bookedCount: 2, maxPatients: 3, status: 1 };
    expect(hasAvailability(slot)).toBe(true);
    expect(hasAvailability({ ...slot, bookedCount: 3 })).toBe(false);
    expect(hasAvailability({ ...slot, status: 0 })).toBe(false);
  });

  it("只从考试专用接口取题并拒绝泄露答案的响应", async () => {
    const row = { id: 1, questionType: 0, title: "题干", options: "[\"甲\"]" };
    enqueue({ body: { code: 200, data: [{ ...row, answer: null, analysis: null }] } });
    const [question] = await healthApi.getExamQuestions(3);
    expect(lastCall().url.endsWith("/quiz/exam/3/questions")).toBe(true);
    expect(lastCall().init.method).toBe("GET");
    expect(question).toMatchObject(row);
    expect(question).not.toHaveProperty("answer");
    expect(question).not.toHaveProperty("analysis");
    enqueue({ body: { code: 200, data: [{ ...row, answer: "A" }] } });
    await expect(healthApi.getExamQuestions(3)).rejects.toThrow("无法开始测评");
  });

  it("商品价格归一为数字，筛选结果不会缩小量程", async () => {
    enqueue({ body: { code: 200, data: [{ id: 1, price: "12.50" }] } });
    const products = await healthApi.getMallProducts({});
    expect(products[0].price).toBe(12.5);
    expect(expandPriceBounds([2, 20], [12.5])).toEqual([2, 20]);
    expect(expandPriceBounds([2, 20], [1, 23])).toEqual([1, 23]);
  });

  it("资讯封面使用默认图、原地址或编码后的文件接口", () => {
    expect(coverUrl()).toBe("/default-product.svg");
    expect(coverUrl("https://test.invalid/a.jpg")).toBe("https://test.invalid/a.jpg");
    expect(coverUrl("图&片.jpg")).toContain("fileName=%E5%9B%BE%26%E7%89%87.jpg");
  });

  it("通知链接映射到新路由，未知链接回退到消息中心", () => {
    expect(notificationRoute("/user/appointment")).toBe("/followup?tab=appointments");
    expect(notificationRoute("/user/mall")).toBe("/mall");
    expect(notificationRoute("/user/ai-analysis")).toBe("/chat");
    expect(notificationRoute("https://test.invalid")).toBe("/messages");
    expect(websocketUrl("/api/personal-health/v1.0", "https://test.invalid")).toBe("wss://test.invalid/api/personal-health/v1.0/ws/notification");
  });
});

describe("数据查询流", () => {
  function stream(...parts: string[]) {
    return new Response(new ReadableStream({
      start(controller) {
        for (const part of parts) controller.enqueue(new TextEncoder().encode(part));
        controller.close();
      },
    }), { headers: { "content-type": "text/event-stream" } });
  }

  it("支持分包、多行数据、同一步更新，并把首轮返回的会话 id 发给第二轮", async () => {
    const fetch = vi.fn().mockResolvedValueOnce(stream(
      'event: step\r\ndata: {"order":1,"step":"query","title":"查询","status":"RUNNING"}\r\n\r',
      '\nevent: step\ndata: {"order":1,"step":"query",\ndata: "title":"查询","status":"SUCCESS"}\n\n',
      'event: result\ndata: {"success":true,"sessionId":"71","answer":"完成"}\n\n',
    )).mockResolvedValueOnce(stream('event: result\ndata: {"success":true,"sessionId":"71"}\n\n'));
    vi.stubGlobal("fetch", fetch);
    const onStep = vi.fn();
    const options = { signal: new AbortController().signal, onStep };
    const first = await streamDataAgent({ question: "第一轮", enableReport: true }, options);
    await streamDataAgent({ question: "第二轮", enableReport: false, sessionId: first.sessionId }, options);
    expect(fetch.mock.calls[0][0]).toMatch(/\/user\/data-agent\/query\/stream$/);
    expect(fetch.mock.calls[0][1].method).toBe("POST");
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({ question: "第一轮", enableReport: true });
    expect(JSON.parse(fetch.mock.calls[1][1].body)).toEqual({ question: "第二轮", enableReport: false, sessionId: "71" });
    const [one, two] = onStep.mock.calls.map(([step]) => step);
    expect(upsertStep([one], two)).toEqual([{ ...one, status: "SUCCESS" }]);
  });

  it("流内错误交给页面处理", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(stream('event: error\ndata: {"message":"查询失败"}\n\n')));
    await expect(streamDataAgent({ question: "测试", enableReport: false }, {
      signal: new AbortController().signal, onStep: vi.fn(),
    })).rejects.toThrow("查询失败");
  });

  it("中断信号传给网络请求，401 不重放", async () => {
    const controller = new AbortController();
    const fetch = vi.fn().mockResolvedValue(new Response(null, { status: 401 }));
    vi.stubGlobal("fetch", fetch);
    await expect(streamDataAgent({ question: "测试", enableReport: false }, {
      signal: controller.signal, onStep: vi.fn(),
    })).rejects.toThrow("登录已失效");
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[0][1].signal).toBe(controller.signal);
  });
});

describe("T7–T9 无后端专用接口时的行为", () => {
  it("报告历史为空，且本地分诊不发网络请求", async () => {
    expect(await healthApi.getReports()).toEqual([]);
    const result = await healthApi.evaluateTriage({ presetId: "test", cards: [
      { id: "1", shortLabel: "记录甲", question: "", severityHint: "standard", answer: "unmeasured" },
      { id: "2", shortLabel: "记录乙", question: "", severityHint: "standard", answer: "no" },
    ], freeText: "没有胸痛" });
    expect(result.handoff.confirmedPositive).toEqual([]);
    expect(result.handoff.confirmedNegative).toEqual(["记录乙"]);
    expect(result.handoff.unassessedOrMissing).toHaveLength(2);
    expect(calls).toHaveLength(0);
  });

  it("读取第二页、取同日最后一条、按指标分组并沿用区间判断", async () => {
    const row = { name: "体温", unit: "℃", value: "36.7", valueRange: "35.5,37.2", createTime: "2026-12-07T08:00:00" };
    enqueue(
      { body: { code: 200, data: Array.from({ length: 100 }, () => row) } },
      { body: { code: 200, data: [
        { ...row, value: "37.2", createTime: "2026-12-07T09:00:00" },
        { ...row, name: "体重", value: "56", valueRange: null },
        { ...row, value: "36.6", createTime: "2026-12-06T09:00:00" },
      ] } },
    );
    expect(await healthApi.getMetricTrends(14)).toEqual([
      { name: "体温", unit: "℃", points: [
        { date: "2026-12-06", value: 36.6, status: "normal" },
        { date: "2026-12-07", value: 37.2, status: "abnormal" },
      ] },
      { name: "体重", unit: "℃", points: [{ date: "2026-12-07", value: 56, status: "abnormal" }] },
    ]);
    expect(calls.map((call) => call.body)).toEqual([
      expect.objectContaining({ size: 100, current: 1 }),
      expect.objectContaining({ size: 100, current: 2 }),
    ]);
    expect(calls.every((call) => call.url.endsWith("/user-health/queryUser"))).toBe(true);
  });

  it("没有体征记录时返回空列表", async () => {
    enqueue({ body: { code: 200, data: [] } });
    expect(await healthApi.getMetricTrends(7)).toEqual([]);
    expect(calls).toHaveLength(1);
  });
});
