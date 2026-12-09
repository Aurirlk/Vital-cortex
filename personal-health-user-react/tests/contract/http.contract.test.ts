import { describe, it, expect, beforeEach } from "vitest";
import { installFetchMock, enqueue, calls, lastCall, getHeader } from "../helpers/fetchMock";
import { http, authStore, ApiError } from "../../src/services/http";
import {
  normalizeTask,
  toVitalMetrics,
  mapTaskStatus,
  isValueInRange,
  healthApi,
} from "../../src/services/healthApi";

describe("A. 账户与鉴权", () => {
  beforeEach(() => {
    installFetchMock();
    authStore.clear();
  });

  it("A-03 请求携带 token 头，且不含 Authorization", async () => {
    authStore.token = "jwt-abc";
    enqueue({ body: { code: 200, msg: "ok", data: { id: 1 } } });

    await http.get("/user/info");

    const call = lastCall();
    expect(getHeader(call, "token")).toBe("jwt-abc");
    expect(getHeader(call, "authorization")).toBeNull();
  });

  it("A-03b 无 token 时不设置 token 头", async () => {
    enqueue({ body: { code: 200, msg: "ok", data: {} } });
    await http.get("/user/info");
    expect(getHeader(lastCall(), "token")).toBeNull();
  });

  it("A-04 401 时静默续期并用新 token 重放", async () => {
    authStore.token = "old-token";
    authStore.refresh = "rt-1";

    enqueue({ status: 401, body: { code: 401, msg: "expired" } });
    enqueue({ body: { code: 200, data: { token: "new-token", refreshToken: "rt-2" } } });
    enqueue({ body: { code: 200, data: { id: 9 } } });

    const data = await http.get<{ id: number }>("/user/info");

    expect(data.id).toBe(9);
    expect(calls.length).toBe(3);
    expect(calls[1].url).toContain("/auth/refresh");
    expect(getHeader(calls[2], "token")).toBe("new-token");
    expect(authStore.token).toBe("new-token");
    expect(authStore.refresh).toBe("rt-2");
  });

  it("A-05 续期失败时清空登录态", async () => {
    authStore.token = "old-token";
    authStore.refresh = "rt-1";

    enqueue({ status: 401, body: { code: 401 } });
    enqueue({ body: { code: 500, msg: "fail" } });

    await expect(http.get("/user/info")).rejects.toBeInstanceOf(ApiError);
    expect(authStore.token).toBeNull();
    expect(authStore.refresh).toBeNull();
  });

  it("A-06 业务码 4010（禁用）不刷新，直接清 token", async () => {
    authStore.token = "t";
    authStore.refresh = "rt";
    enqueue({ status: 401, body: { code: 4010, msg: "账号已被禁用" } });

    await expect(http.get("/user/info")).rejects.toThrow();
    expect(authStore.token).toBeNull();
    expect(calls.some((c) => c.url.includes("/auth/refresh"))).toBe(false);
  });

  it("A-07 业务码 4011（系统繁忙）不清 token", async () => {
    authStore.token = "t";
    authStore.refresh = "rt";
    enqueue({ status: 401, body: { code: 4011, msg: "系统繁忙" } });

    await expect(http.get("/user/info")).rejects.toMatchObject({ code: 4011 });
    expect(authStore.token).toBe("t");
    expect(authStore.refresh).toBe("rt");
  });

  it("A-08 并发 401 只触发一次 refresh", async () => {
    authStore.token = "old";
    authStore.refresh = "rt";

    enqueue({ status: 401, body: { code: 401 } });
    enqueue({ status: 401, body: { code: 401 } });
    enqueue({ status: 401, body: { code: 401 } });
    enqueue({ body: { code: 200, data: { token: "new", refreshToken: "rt2" } } });
    enqueue({ body: { code: 200, data: {} } });
    enqueue({ body: { code: 200, data: {} } });
    enqueue({ body: { code: 200, data: {} } });

    await Promise.all([http.get("/a"), http.get("/b"), http.get("/c")]);

    const refreshes = calls.filter((c) => c.url.includes("/auth/refresh"));
    expect(refreshes.length).toBe(1);
  });

  /* ---------------- 登录语义：账号密码，不得出现验证码 ---------------- */

  it("L-01 登录发送 userAccount / userPwd（后端 UserLoginDTO 字段）", async () => {
    enqueue({ body: { code: 200, data: { token: "tk", role: 2, refreshToken: "rt" } } });

    await healthApi.login("zhangsan", "Passw0rd!");

    const call = lastCall();
    expect(call.url).toContain("/user/login");
    expect(call.init.method).toBe("POST");
    const body = call.body as Record<string, unknown>;
    expect(body).toEqual({ userAccount: "zhangsan", userPwd: "Passw0rd!" });
    expect(body).not.toHaveProperty("phone");
    expect(body).not.toHaveProperty("password");
    expect(authStore.token).toBe("tk");
    expect(authStore.refresh).toBe("rt");
  });

  it("L-02 登录失败（code != 200）抛错且不写 token", async () => {
    enqueue({ body: { code: 400, msg: "账号或密码错误", data: null } });

    await expect(healthApi.login("zhangsan", "bad")).rejects.toThrow("账号或密码错误");
    expect(authStore.token).toBeNull();
  });

  it("L-03 注册发送 UserRegisterDTO 字段", async () => {
    enqueue({ body: { code: 200, data: null } });

    await healthApi.register({ userAccount: "u1", userPwd: "p1", userName: "张三" });

    const body = lastCall().body as Record<string, unknown>;
    expect(body).toMatchObject({ userAccount: "u1", userPwd: "p1", userName: "张三" });
  });

  it("L-04 退出登录调用 /user/logout 并清空本地 token", async () => {
    authStore.token = "tk";
    authStore.refresh = "rt";
    enqueue({ body: { code: 200, data: null } });

    await healthApi.logout();

    expect(lastCall().url).toContain("/user/logout");
    expect(authStore.token).toBeNull();
    expect(authStore.refresh).toBeNull();
  });
});

describe("H. 健康数据", () => {
  beforeEach(() => {
    installFetchMock();
  });

  it("H-01 体征明细走 POST /user-health/queryUser，而不是 daysQuery", async () => {
    enqueue({ body: { code: 200, data: [], total: 0 } });

    await healthApi.getVitals();

    const call = lastCall();
    expect(call.url).toContain("/user-health/queryUser");
    expect(call.init.method).toBe("POST");
    expect(call.url).not.toContain("daysQuery");
    const body = call.body as Record<string, unknown>;
    expect(body).toHaveProperty("current", 1);
    expect(body).toHaveProperty("startTime");
    expect(body).toHaveProperty("endTime");
  });

  it("H-02 空数组是空态：返回 [] 且不抛错", async () => {
    enqueue({ body: { code: 200, data: [], total: 0 } });
    await expect(healthApi.getVitals()).resolves.toEqual([]);
  });

  it("H-03 同指标多条记录聚合为一张卡，sparkline 取最近 6 条", () => {
    const records = Array.from({ length: 8 }, (_, i) => ({
      healthModelConfigId: 1,
      name: "体温",
      value: 36 + i * 0.1,
      createTime: `2026-12-0${(i % 8) + 1} 08:00:00`,
      unit: "℃",
      valueRange: "35.5,37.2",
    }));

    const metrics = toVitalMetrics(records);
    expect(metrics).toHaveLength(1);
    expect(metrics[0].label).toBe("体温");
    expect(metrics[0].sparkline).toHaveLength(6);
  });

  it("H-04 正常区间判定与旧 statusCheck 一致（严格大于小于）", () => {
    expect(isValueInRange(36.5, "35.5,37.2")).toBe(true);
    expect(isValueInRange(35.5, "35.5,37.2")).toBe(false);
    expect(isValueInRange(37.2, "35.5,37.2")).toBe(false);
    expect(isValueInRange(38, "35.5,37.2")).toBe(false);
    // 旧实现：valueRange 缺失 → statusCheck 返回 undefined → UI 显示「异常」
    expect(isValueInRange(36.5, null)).toBe(false);
    expect(isValueInRange(36.5, undefined)).toBe(false);
  });

  it("H-05 越界值映射为 attention，区间内为 normal", () => {
    const metrics = toVitalMetrics([
      {
        healthModelConfigId: 2,
        name: "血糖",
        value: "11.2",
        createTime: "2026-12-07 07:00:00",
        unit: "mmol/L",
        valueRange: "3.9,6.1",
      },
    ]);
    expect(metrics[0].status).toBe("attention");
  });
});

describe("F. 随访", () => {
  beforeEach(() => {
    installFetchMock();
  });

  it("F-01 任务状态保留四态（0/1/2/3）", () => {
    expect(mapTaskStatus(0)).toBe("pending");
    expect(mapTaskStatus(1)).toBe("in_progress");
    expect(mapTaskStatus(2)).toBe("completed");
    expect(mapTaskStatus(3)).toBe("overdue");
    expect(mapTaskStatus(undefined)).toBe("pending");
  });

  it("F-02 任务字段归一，保留 rawStatus 与医生名", () => {
    const task = normalizeTask({
      id: 5,
      title: "测体温",
      taskType: "indicator",
      status: 3,
      dueDate: "2026-12-07",
      description: "每天两次",
      doctorName: "李医生",
    });
    expect(task).toMatchObject({
      id: "5",
      title: "测体温",
      category: "indicator",
      status: "overdue",
      rawStatus: 3,
      dueLabel: "2026-12-07",
      description: "每天两次",
      doctorName: "李医生",
    });
  });

  it("F-03 运动类任务不再被吞成 indicator", () => {
    expect(normalizeTask({ id: 1, taskType: "exercise", status: 0 }).category).toBe("exercise");
    expect(normalizeTask({ id: 2, taskType: "运动", status: 0 }).category).toBe("exercise");
  });

  it("F-04 打卡字段是 content 而非 remark，taskId 为 number", async () => {
    enqueue({ body: { code: 200, data: null } });
    enqueue({ body: { code: 200, data: { id: 9 } } }); // /user/info
    enqueue({ body: { code: 200, data: [] } }); // 任务列表

    await healthApi.submitCheckin("5", "今天情况良好");

    const checkinCall = calls[0];
    expect(checkinCall.url).toContain("/followup/checkin");
    const body = checkinCall.body as Record<string, unknown>;
    expect(body).toHaveProperty("content", "今天情况良好");
    expect(body).toHaveProperty("taskId", 5);
    expect(typeof body.taskId).toBe("number");
    expect(body).not.toHaveProperty("remark");
  });

  it("F-05 打卡内容为空时拒绝提交（旧端必填语义）", async () => {
    await expect(healthApi.submitCheckin("5", "   ")).rejects.toThrow("请输入打卡内容");
    expect(calls.length).toBe(0);
  });

  it("F-06 任务列表为空是空态，不抛错", async () => {
    enqueue({ body: { code: 200, data: { id: 9 } } });
    enqueue({ body: { code: 200, data: [] } });
    await expect(healthApi.getFollowupTasks()).resolves.toEqual([]);
  });

  it("F-07 打卡记录走 /followup/task/{id}/records", async () => {
    enqueue({ body: { code: 200, data: [{ id: 1, taskId: 5, content: "ok" }] } });
    const list = await healthApi.getTaskRecords("5");
    expect(lastCall().url).toContain("/followup/task/5/records");
    expect(list).toHaveLength(1);
  });
});

describe("R. 报告与 PDF", () => {
  beforeEach(() => {
    installFetchMock();
  });

  it("R-01 报告列表不发起任何请求（后端无列表接口）", async () => {
    const reports = await healthApi.getReports();
    expect(reports).toEqual([]);
    expect(calls.length).toBe(0);
  });

  it("R-02 上传解析走 POST /pdf/parse，multipart 字段名 file", async () => {
    enqueue({ body: { code: 200, data: { systolic: "120", rawText: "x" } } });

    const file = new File(["%PDF-1.4"], "report.pdf", { type: "application/pdf" });
    const result = await healthApi.parsePdf(file);

    const call = lastCall();
    expect(call.url).toContain("/pdf/parse");
    expect(call.init.method).toBe("POST");
    expect(call.body).toBeInstanceOf(FormData);
    expect((call.body as FormData).get("file")).toBeTruthy();
    expect(result.systolic).toBe("120");
  });

  it("R-03 健康档案 PDF 下载地址指向 /report/health-pdf", () => {
    expect(healthApi.healthPdfUrl()).toContain("/report/health-pdf");
  });
});

describe("U. 用户资料与设置", () => {
  beforeEach(() => {
    installFetchMock();
  });

  it("U-01 getMe 走 GET /user/info", async () => {
    enqueue({ body: { code: 200, data: { id: 7, userAccount: "u7", userName: "张三" } } });
    const me = await healthApi.getMe();
    expect(lastCall().url).toContain("/user/info");
    expect(me.userName).toBe("张三");
  });

  it("U-02 资料更新走 PUT /user/update", async () => {
    enqueue({ body: { code: 200, data: null } });
    await healthApi.updateProfile({ userAccount: "u7", userName: "李四" });
    const call = lastCall();
    expect(call.url).toContain("/user/update");
    expect(call.init.method).toBe("PUT");
  });

  it("U-03 改密走 PUT /user/updatePwd { oldPwd, newPwd }", async () => {
    enqueue({ body: { code: 200, data: null } });
    await healthApi.updatePassword("old", "new");
    const call = lastCall();
    expect(call.url).toContain("/user/updatePwd");
    expect(call.body).toEqual({ oldPwd: "old", newPwd: "new" });
  });

  it("U-04 设置读写走 /user/settings", async () => {
    enqueue({ body: { code: 200, data: { notification: { systemNotify: false } } } });
    const settings = await healthApi.getSettings();
    expect(lastCall().url).toContain("/user/settings");
    expect(settings).toHaveProperty("notification");

    enqueue({ body: { code: 200, data: null } });
    await healthApi.updateSettings({ notification: { systemNotify: true } });
    expect(lastCall().init.method).toBe("PUT");
  });
});

describe("C. AI 会话", () => {
  beforeEach(() => {
    installFetchMock();
  });

  it("C-01 会话列表 / 会话消息 / 删除会话", async () => {
    enqueue({ body: { code: 200, data: [{ id: 1, title: "会话一" }] } });
    const list = await healthApi.getConversations();
    expect(lastCall().url).toContain("/ai/conversations");
    expect(list).toHaveLength(1);

    enqueue({ body: { code: 200, data: [{ id: 2, role: "user", content: "hi" }] } });
    const msgs = await healthApi.getConversationMessages(1);
    expect(lastCall().url).toContain("/ai/conversations/1/messages");
    expect(msgs[0].content).toBe("hi");

    enqueue({ body: { code: 200, data: null } });
    await healthApi.deleteConversation(1);
    expect(lastCall().url).toContain("/ai/conversations/1");
    expect(lastCall().init.method).toBe("DELETE");
  });

  it("C-02 关键词抽取走 POST /ai/keywords/extract", async () => {
    enqueue({ body: { code: 200, data: ["血糖", "饮食"] } });
    const kw = await healthApi.extractKeywords("血糖高怎么办");
    expect(lastCall().url).toContain("/ai/keywords/extract");
    expect(kw).toEqual(["血糖", "饮食"]);
  });
});

describe("S. 契约快照与降级", () => {
  beforeEach(() => {
    installFetchMock();
  });

  it("S-01 分诊预设来自内置数据且非空", async () => {
    const presets = await healthApi.getPresets();
    expect(presets.length).toBeGreaterThan(0);
    expect(presets[0].cards.length).toBeGreaterThan(0);
  });

  it("S-02 趋势明细请求失败时透传错误", async () => {
    enqueue({ body: { code: 500, msg: "读取失败" } });
    await expect(healthApi.getMetricTrends(7)).rejects.toThrow("读取失败");
  });
});
