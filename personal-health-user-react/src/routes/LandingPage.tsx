import React, { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { LandingPage as LandingView } from "../pages/LandingPage";
import type { NavTab } from "../services/apiContract";
import { TAB_ROUTES } from "../router";
import { enterDemoMode } from "../context/HealthDataContext";

/**
 * 官网首页路由包装
 * 复用骨架 LandingPage（保留其版式与动效），仅把"进入工作台"改为路由跳转。
 *
 * 「演示工作台」入口会显式开启演示模式：全程 Mock 数据并在各页面顶部标注，
 * 不会伪装成真实用户数据，也不会打真实接口。
 */
export const LandingPage: React.FC = () => {
  const navigate = useNavigate();

  const handleEnterWorkspace = useCallback(
    (tab: NavTab = "overview") => {
      enterDemoMode();
      navigate(TAB_ROUTES[tab] ?? "/overview");
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [navigate]
  );

  return <LandingView onEnterWorkspace={handleEnterWorkspace} />;
};
