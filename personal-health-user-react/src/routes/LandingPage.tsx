import React, { useCallback, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { LandingPage as LandingView } from "../pages/LandingPage";
import type { NavTab } from "../services/apiContract";
import { TAB_ROUTES } from "../router";
import { enterDemoMode } from "../context/HealthDataContext";
import { SignedIn } from "../pages/FeatureControls";
import { NewsList } from "../pages/NewsPanels";

/**
 * 官网首页路由包装
 * 复用骨架 LandingPage（保留其版式与动效），仅把"进入工作台"改为路由跳转。
 *
 * 「演示工作台」入口会显式开启演示模式：全程 Mock 数据并在各页面顶部标注，
 * 不会伪装成真实用户数据，也不会打真实接口。
 */
export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const { hash } = useLocation();

  useEffect(() => {
    if (hash === "#news-list") document.getElementById("news-list")?.scrollIntoView();
  }, [hash]);

  const handleEnterWorkspace = useCallback(
    (tab: NavTab = "overview") => {
      enterDemoMode();
      navigate(TAB_ROUTES[tab] ?? "/overview");
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [navigate]
  );

  return <>
    <nav className="flex justify-center gap-4 bg-sky-50 px-4 py-2 text-sm font-medium text-sky-800" aria-label="官网服务">
      <Link to="/#news-list">健康资讯</Link>
      <Link to="/mall">健康商城</Link>
    </nav>
    <LandingView onEnterWorkspace={handleEnterWorkspace} />
    <div id="news-list" className="mx-auto max-w-6xl scroll-mt-24 space-y-3 p-4 sm:p-6">
      <h2 className="text-lg font-semibold">健康资讯</h2>
      <SignedIn><NewsList /></SignedIn>
    </div>
  </>;
};
