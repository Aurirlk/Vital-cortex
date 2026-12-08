import React from "react";
import { motion } from "framer-motion";
import {
  Activity,
  BarChart3,
  Bot,
  CalendarCheck2,
  FileHeart,
  Globe,
  Sparkles,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import type { NavTab } from "../services/apiContract";

interface AppShellProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onBackToHome: () => void;
  pendingCount: number;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{
  id: NavTab;
  label: string;
  sub: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "overview", label: "健康总览", sub: "体征与今日恢复", icon: Activity },
  { id: "consult", label: "AI 智诊", sub: "卡片点选与语音导读", icon: Sparkles },
  { id: "chat", label: "AI 对话", sub: "深度思考与多轮问答", icon: Bot },
  { id: "analytics", label: "趋势图表", sub: "ECharts 折线/饼/柱", icon: BarChart3 },
  { id: "followup", label: "随访计划", sub: "打卡与复诊日程", icon: CalendarCheck2 },
  { id: "reports", label: "检验报告", sub: "异常提纯解读", icon: FileHeart },
];

export const AppShell: React.FC<AppShellProps> = ({
  activeTab,
  onSelectTab,
  onBackToHome,
  pendingCount,
  children,
}) => {
  return (
    <div className="aurora-canvas min-h-screen flex flex-col">
      {/* Top Frosted Glass Header */}
      <header className="sticky top-0 z-30 glass-panel border-b border-slate-200/70">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          {/* Brand */}
          <button
            type="button"
            onClick={onBackToHome}
            className="flex items-center gap-3 text-left group"
            title="返回 VitalPulse 官网首页"
          >
            <motion.div
              whileHover={{ rotate: 6, scale: 1.04 }}
              transition={{ type: "spring", stiffness: 420, damping: 24 }}
              className="relative h-9 w-9 rounded-xl bg-gradient-to-br from-sky-500 via-cyan-500 to-teal-400 text-white flex items-center justify-center shadow-md shadow-sky-500/20"
            >
              <Activity className="h-5 w-5" />
            </motion.div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-semibold tracking-tight text-slate-900 text-base group-hover:text-sky-700 transition-colors">
                  VitalPulse
                </span>
                <span className="hidden sm:inline-flex items-center rounded-full bg-sky-50 border border-sky-200/70 px-2 py-0.5 text-[11px] font-medium text-sky-700">
                  智康云 · 患者工作台
                </span>
              </div>
              <p className="text-[11px] text-slate-500 hidden sm:block">
                点击返回官网首页 · 明亮临床科技工作台
              </p>
            </div>
          </button>

          {/* Desktop Capsule Navigation */}
          <nav className="hidden md:flex items-center gap-1 rounded-full bg-slate-100/80 p-1 border border-slate-200/70">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onSelectTab(item.id)}
                  className={`relative flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs lg:text-sm font-medium whitespace-nowrap transition-colors ${
                    isActive ? "text-sky-700" : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="nav-active-pill"
                      transition={{ type: "spring", stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-white shadow-sm border border-sky-100"
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-1.5">
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                    {item.id === "followup" && pendingCount > 0 && (
                      <span className="ml-0.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-sky-500 px-1 text-[10px] font-semibold text-white tabular-nums">
                        {pendingCount}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </nav>

          {/* Right Status + Profile */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onBackToHome}
              className="hidden lg:inline-flex items-center gap-1.5 rounded-full bg-white/90 hover:bg-sky-50 border border-slate-200/80 hover:border-sky-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-sky-700 transition"
            >
              <Globe className="h-3.5 w-3.5" />
              官网首页
            </button>
            <div className="flex items-center gap-2 rounded-full bg-white border border-slate-200/80 pl-1.5 pr-3 py-1 shadow-xs">
              <div className="h-7 w-7 rounded-full bg-gradient-to-br from-sky-100 to-cyan-100 text-sky-700 flex items-center justify-center">
                <UserRound className="h-4 w-4" />
              </div>
              <div className="leading-tight hidden sm:block">
                <div className="text-xs font-semibold text-slate-800">陈女士</div>
                <div className="text-[10px] text-slate-400">胃早癌 ESD 术后</div>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-6 pb-24 md:pb-10">
        {children}
      </main>

      {/* Subtle Footer */}
      <footer className="hidden md:block border-t border-slate-200/60 bg-white/50">
        <div className="mx-auto max-w-7xl px-6 py-3 flex items-center justify-between text-xs text-slate-400">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-sky-500" />
            <span>本系统提供结构化随访信息梳理与预警提示，不替代临床医生面诊与正式处方。</span>
          </div>
          <span>React + TypeScript + Framer Motion · 独立前端原型</span>
        </div>
      </footer>

      {/* Mobile Bottom Tab Bar */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 glass-panel border-t border-slate-200/80 px-1.5 py-1.5">
        <div className="grid grid-cols-6 gap-0.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onSelectTab(item.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl text-[11px] font-medium ${
                  isActive ? "text-sky-600 bg-sky-50/80" : "text-slate-500"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
