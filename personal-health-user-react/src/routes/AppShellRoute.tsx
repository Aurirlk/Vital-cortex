import React, { useMemo } from "react";
import { Outlet } from "react-router-dom";
import { AppShell as ShellView, ShellContext } from "../layouts/AppShell";
import { useHealthData } from "../context/HealthDataContext";

/**
 * 外壳逻辑包装：把全局数据（待办数、真实登录用户）注入 ShellContext。
 * 模板仍归 layouts/AppShell.tsx（纯展示），此处只做接线。
 *
 * 用户身份一律来自 GET /user/info，禁止写死示例人物。
 */
export const AppShell: React.FC = () => {
  const { pendingCount, patientName, me } = useHealthData();

  const meta = useMemo(
    () => ({ pendingCount, patientName, userAccount: me.data?.userAccount ?? "" }),
    [pendingCount, patientName, me.data]
  );

  return (
    <ShellContext.Provider value={meta}>
      <ShellView>
        <Outlet />
      </ShellView>
    </ShellContext.Provider>
  );
};
