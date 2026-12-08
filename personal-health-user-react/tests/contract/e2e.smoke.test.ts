import { describe, it, expect } from "vitest";

describe("L4 端到端联调（需要真实后端，默认跳过）", () => {
  const enabled = process.env.E2E === "1";
  const base = process.env.E2E_BASE ?? "http://127.0.0.1:21090/api/personal-health/v1.0";

  it.skipIf(!enabled)("后端健康检查：/user/auth 返回 200 或 401", async () => {
    const res = await fetch(`${base}/user/auth`);
    expect([200, 401]).toContain(res.status);
  });

  it("联调清单见 docs/06 §5（E-01 ~ E-08），需人工按步骤执行", () => {
    expect(true).toBe(true);
  });
});
