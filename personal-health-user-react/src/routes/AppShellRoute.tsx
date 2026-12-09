import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Outlet } from "react-router-dom";
import { AppShell as ShellView, ShellContext } from "../layouts/AppShell";
import { useHealthData } from "../context/HealthDataContext";
import { authStore } from "../services/http";
import { healthApi } from "../services/healthApi";
import { addWsListener, closeWs, connectWs, removeWsListener } from "../services/ws";
import { MessagePanel } from "../pages/MessagePanel";
import { SignedIn } from "../pages/FeatureControls";

const MessageContext = createContext({ notificationVersion: 0, refreshUnread: () => {} });

export function MessagesPage() {
  const notifications = useContext(MessageContext);
  return <SignedIn><MessagePanel {...notifications} /></SignedIn>;
}

/**
 * 外壳逻辑包装：把全局数据（待办数、真实登录用户）注入 ShellContext。
 * 模板仍归 layouts/AppShell.tsx（纯展示），此处只做接线。
 *
 * 用户身份一律来自 GET /user/info，禁止写死示例人物。
 */
export const AppShell: React.FC = () => {
  const { pendingCount, patientName, me } = useHealthData();
  const signedIn = !!authStore.token;
  const [unread, setUnread] = useState<number>();
  const [notificationVersion, setVersion] = useState(0);
  const refreshUnread = useCallback(() => setVersion((n) => n + 1), []);

  useEffect(() => {
    if (!signedIn) return;
    addWsListener(refreshUnread);
    connectWs();
    return () => { removeWsListener(refreshUnread); closeWs(); };
  }, [signedIn, refreshUnread]);

  useEffect(() => {
    if (!signedIn) { setUnread(undefined); return; }
    let current = true;
    void healthApi.getUnreadCount().then(
      (count) => { if (current) setUnread(count); },
      () => { if (current) setUnread(undefined); },
    );
    return () => { current = false; };
  }, [signedIn, notificationVersion]);

  const meta = useMemo(
    () => ({ pendingCount, patientName, userAccount: me.data?.userAccount ?? "", unread, signedIn }),
    [pendingCount, patientName, me.data, unread, signedIn]
  );

  return (
    <ShellContext.Provider value={meta}>
      <ShellView>
        <MessageContext.Provider value={{ notificationVersion, refreshUnread }}>
          <Outlet />
        </MessageContext.Provider>
      </ShellView>
    </ShellContext.Provider>
  );
};
