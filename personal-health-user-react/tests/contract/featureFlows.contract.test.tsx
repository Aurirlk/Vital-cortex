import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AppointmentPanel } from "../../src/pages/AppointmentPanel";
import { QuizPanel } from "../../src/pages/QuizPanel";
import { calls, enqueue, installFetchMock } from "../helpers/fetchMock";

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  installFetchMock();
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(() => root.unmount());
  container.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const response = (data: unknown) => ({ body: { code: 200, data } });
function button(label: string) {
  const target = [...container.querySelectorAll("button")].find((node) => node.textContent?.trim() === label);
  if (!target) throw new Error(`找不到按钮 ${label}`);
  return target;
}

it("取消预约前确认，取消成功后重新拉取列表并展示空态", async () => {
  const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
  enqueue(response([]), response([{ id: 9, status: 0, doctorName: "测试医生", timeSlot: "morning" }]));
  await act(async () => { root.render(<AppointmentPanel />); });
  expect(container.textContent).toContain("测试医生");
  await act(async () => { button("取消预约").click(); });
  expect(calls).toHaveLength(2);
  enqueue(response(null), response([]));
  await act(async () => { button("取消预约").click(); });
  expect(confirm).toHaveBeenCalledTimes(2);
  expect(calls[2].url).toMatch(/\/appointment\/cancel\/9$/);
  expect(calls[3].url).toMatch(/\/appointment\/query$/);
  expect(calls[3].body).toEqual({});
  expect(container.textContent).toContain("暂无预约记录");
});

it("倒计时归零只交卷一次，并展示记录接口返回的得分", async () => {
  vi.useFakeTimers();
  const exam = { id: 4, title: "测试卷", durationMinutes: 1, totalScore: 10 };
  enqueue(response([exam]), response([]));
  await act(() => root.render(<QuizPanel />));
  enqueue(
    response(exam),
    response([{ id: 55, title: "测试题", questionType: 0, options: '["甲","乙"]' }]),
    response({ id: 8, examId: 4, status: 0 }),
  );
  await act(() => button("开始答题").click());
  const answer = container.querySelector<HTMLInputElement>("input[type=radio]");
  if (!answer) throw new Error("试卷未显示选项");
  await act(() => answer.click());
  enqueue(response(null), response([{ id: 8, examId: 4, status: 1, score: 10, correctCount: 1, totalScore: 10 }]));
  await act(async () => { await vi.advanceTimersByTimeAsync(61000); });
  const submits = calls.filter((call) => call.url.endsWith("/quiz/submit/8"));
  expect(submits).toHaveLength(1);
  expect(submits[0].body).toEqual([{ questionId: 55, answer: "A" }]);
  expect(calls.at(-1)?.url).toMatch(/\/quiz\/records$/);
  expect(container.textContent).toContain("得分 10/10");
  expect(container.textContent).toContain("答对 1/1");
});
