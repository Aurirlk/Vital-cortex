import { vi } from "vitest";

/**
 * 测试环境准备：
 *  - 每个用例前清空 sessionStorage 与 mock 记录
 *  - 具体用例内调用 installFetchMock() 安装自己的 fetch 实现
 *    （不要在此处统一安装，否则会覆盖用例内更精细的预设）
 */
export function beforeEachReset() {
  sessionStorage.clear();
  vi.restoreAllMocks();
}

export {};
