import React, { createContext, useContext, useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  BarChart3,
  Bot,
  CalendarCheck2,
  FileHeart,
  Sparkles,
  ShieldCheck,
  UserRound,
} from "lucide-react";

/* ============================================================================
 * 应用外壳 —— 排版基准完全对齐骨架 LandingPage：
 *  - 容器 max-w-7xl + px-4/sm:px-6/lg:px-8（与首页一致，切换页面不跳动）
 *  - 顶栏 h-16 玻璃拟态
 *  - 主区上下留白 py-10 sm:py-14，比骨架再大一档，强化"大气"
 *  - 卡片圆角统一 rounded-2xl，与骨架 clinical-card 一致
 * ==========================================================================*/

export const ShellContext = createContext<{
  pendingCount: number;
  patientName: string;
  userAccount: string;
  unread?: number;
  signedIn: boolean;
}>({ pendingCount: 0, patientName: "", userAccount: "", signedIn: false });
export const useShellMeta = () => useContext(ShellContext);

const NAV_ITEMS = [
  { to: "/overview", label: "健康总览", icon: Activity },
  { to: "/triage", label: "分诊辅助", icon: Sparkles },
  { to: "/analytics", label: "评估报告", icon: BarChart3 },
  { to: "/followup", label: "随访计划", icon: CalendarCheck2 },
  { to: "/reports", label: "检验报告", icon: FileHeart },
  { to: "/chat", label: "AI 对话", icon: Bot },
] as const;

export const AppShell: React.FC<{ children?: React.ReactNode }> = ({ children }) => {
  const location = useLocation();
  const { pendingCount, patientName, userAccount, signedIn, unread } = useShellMeta();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div className="ph-aurora flex min-h-screen flex-col">
      {/* 顶栏 */}
      <header
        className={`ph-glass sticky top-0 z-40 border-b transition-all duration-200 ${
          scrolled ? "border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.04)]" : "border-transparent"
        }`}
      >
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <NavLink to="/" className="group flex shrink-0 items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 via-cyan-500 to-teal-400 text-white shadow-lg shadow-sky-500/25 transition-transform duration-200 group-hover:rotate-6">
              <Activity className="h-[22px] w-[22px]" />
            </span>
            <span className="hidden flex-col leading-tight sm:flex">
              <span className="text-[17px] font-semibold tracking-tight text-slate-900">
                智康云
              </span>
              <span className="text-[11px] text-slate-400">个人健康管理系统</span>
            </span>
          </NavLink>

          {/* 桌面导航：无底色容器，激活态用独立胶囊滑块 */}
          <nav className="hidden items-center gap-1 md:flex">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = location.pathname.startsWith(item.to);
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={`relative flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                    active ? "text-sky-700" : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="nav-pill"
                      transition={{ type: "spring", stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-full border border-sky-100 bg-white shadow-sm shadow-sky-500/5"
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-2 whitespace-nowrap">
                    <Icon className="h-[17px] w-[17px]" />
                    {item.label}
                    {item.to === "/followup" && pendingCount > 0 && (
                      <span className="num inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-sky-500 px-1 text-[10px] font-semibold text-white">
                        {pendingCount}
                      </span>
                    )}
                  </span>
                </NavLink>
              );
            })}
          </nav>

          <details className="relative shrink-0" key={location.pathname}>
            <summary className="flex cursor-pointer list-none items-center gap-2.5 rounded-full border border-slate-200/80 bg-white/90 p-1.5 sm:pr-4" aria-label="账户菜单">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-sky-100 text-sky-700"><UserRound className="h-[18px] w-[18px]" /></span>
              <span className="hidden text-[13px] font-semibold text-slate-800 sm:block">{patientName || (signedIn ? userAccount || "我的账户" : "未登录")}</span>
              {!!unread && <span aria-label={`${unread} 条未读消息`} className="absolute right-0 top-0 h-2.5 w-2.5 rounded-full bg-rose-600" />}
            </summary>
            <div className="absolute right-0 z-10 mt-2 min-w-36 space-y-2 rounded-xl border bg-white p-3 text-sm shadow">
              <NavLink className="block text-sky-800" to={signedIn ? "/profile" : "/login"}>{signedIn ? "个人中心" : "登录"}</NavLink>
              {signedIn && <>
                <NavLink className="block" to="/messages">消息 {!!unread && <span className="text-rose-700">（{unread}）</span>}</NavLink>
                <NavLink className="block" to="/saved">我的收藏</NavLink>
              </>}
            </div>
          </details>
        </div>
      </header>

      {/* 主区 */}
      <main className="flex-1 pb-28 md:pb-16">
        <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8 lg:py-14">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            >
              {children ?? <Outlet />}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      {/* 页脚 */}
      <footer className="hidden border-t border-slate-200/60 bg-white/50 md:block">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-6 px-4 py-5 text-xs text-slate-400 sm:px-6 lg:px-8">
          <span className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-sky-500" />
            本系统提供结构化健康信息梳理与预警提示，不替代临床医生面诊与正式处方。
          </span>
          <span className="whitespace-nowrap">© 2026 智康云</span>
        </div>
      </footer>

      {/* 移动端底栏 */}
      <nav className="ph-glass fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/80 md:hidden">
        <div className="grid grid-cols-6">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = location.pathname.startsWith(item.to);
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={`flex min-h-[58px] flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors ${
                  active ? "text-sky-600" : "text-slate-500"
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
