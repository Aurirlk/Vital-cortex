import React from "react";
import { createHashRouter, Navigate, useNavigate } from "react-router-dom";
import { AppShell } from "./routes/AppShellRoute";
import { LandingPage } from "./routes/LandingPage";
import { OverviewPage } from "./routes/OverviewPage";
import { FollowupPage } from "./routes/FollowupPage";
import { ReportsPage } from "./routes/ReportsPage";
import { ChatPage } from "./routes/ChatPage";
import { TriagePage } from "./routes/TriagePage";
import { LoginPage } from "./routes/LoginPage";
import { RegisterPage } from "./routes/RegisterPage";
import { ProfilePage } from "./routes/ProfilePage";
import { SignedIn } from "./pages/FeatureControls";
import { MallPanel } from "./pages/MallPanel";
import { QuizPanel } from "./pages/QuizPanel";
import { NewsDetailPanel, NewsList } from "./pages/NewsPanels";
import { MessagesPage } from "./routes/AppShellRoute";
import type { NavTab } from "./services/apiContract";

/** 一级导航 → 路由路径，供页面内跳转复用 */
export const TAB_ROUTES: Record<NavTab, string> = {
  overview: "/overview",
  consult: "/triage",
  analytics: "/analytics",
  followup: "/followup",
  reports: "/reports",
  chat: "/chat",
};

/** 给页面组件提供 onNavigate(tab) 语义的适配钩子 */
export function useNavigateTab() {
  const navigate = useNavigate();
  return React.useCallback(
    (tab: NavTab) => {
      navigate(TAB_ROUTES[tab] ?? "/overview");
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [navigate]
  );
}

/* 路由表使用 Hash 路由：与旧 Vue 端 createWebHashHistory 一致，
   静态托管（nginx / OSS）无需额外 rewrite 配置。 */
export const router = createHashRouter([
  { path: "/", element: <LandingPage /> },
  { path: "/login", element: <LoginPage /> },
  { path: "/register", element: <RegisterPage /> },
  {
    path: "/",
    element: <AppShell />,
    children: [
      { path: "overview", element: <OverviewPage /> },
      { path: "triage", element: <TriagePage /> },
      { path: "analytics", lazy: async () => ({ Component: (await import("./routes/AnalyticsIslandPage")).AnalyticsIslandPage }) },
      { path: "followup", element: <FollowupPage /> },
      { path: "reports", element: <ReportsPage /> },
      { path: "chat", element: <ChatPage /> },
      { path: "profile", element: <ProfilePage /> },
      { path: "quiz", element: <SignedIn><QuizPanel /></SignedIn> },
      { path: "mall", element: <SignedIn><MallPanel /></SignedIn> },
      { path: "news/:id", element: <SignedIn><NewsDetailPanel /></SignedIn> },
      { path: "saved", element: <SignedIn><NewsList saved /></SignedIn> },
      { path: "messages", element: <MessagesPage /> },
    ],
  },
  { path: "*", element: <Navigate to="/" replace /> },
]);
