import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Activity, ArrowRight, ShieldCheck, UserRound, Lock } from "lucide-react";
import { healthApi } from "../services/healthApi";
import { exitDemoMode } from "../context/HealthDataContext";

/**
 * 登录页
 * 语义基线：与旧 views/login/Login.vue 完全一致 —— 账号 + 密码，
 * POST /user/login { userAccount, userPwd }。
 *
 * 旧端已明确下线短信验证码登录（项目没有发码/校验接口，保留就是假入口），
 * 本页不得再出现「验证码」「获取验证码」这类没有后端支撑的语义。
 */
export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const [account, setAccount] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!account.trim()) {
      setError("请输入账号");
      return;
    }
    if (!password) {
      setError("请输入密码");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      exitDemoMode();
      await healthApi.login(account.trim(), password);
      navigate("/overview");
    } catch (err) {
      setError((err as Error).message || "登录失败，请重试");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="ph-aurora flex min-h-screen items-center justify-center px-4 py-12">
      <div className="grid w-full max-w-5xl grid-cols-1 overflow-hidden rounded-[28px] border border-slate-200/70 bg-white shadow-[0_32px_80px_-40px_rgba(2,132,199,0.35)] lg:grid-cols-2">
        {/* 品牌区 */}
        <aside className="relative hidden flex-col justify-between bg-gradient-to-br from-sky-600 via-sky-500 to-cyan-500 p-12 text-white lg:flex">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15 backdrop-blur">
              <Activity className="h-6 w-6" />
            </span>
            <span className="text-lg font-semibold tracking-tight">智康云</span>
          </div>

          <div>
            <h2 className="text-[32px] font-bold leading-[1.25]">
              您的随身
              <br />
              AI 健康管家
            </h2>
            <ul className="mt-8 space-y-4 text-sm text-white/85">
              {[
                "术后恢复逐项排查，30 秒完成",
                "化验单自动提纯，重点一目了然",
                "随访打卡与复诊提醒不再遗漏",
              ].map((t) => (
                <li key={t} className="flex items-start gap-2.5">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-cyan-200" />
                  {t}
                </li>
              ))}
            </ul>
          </div>

          <p className="text-xs text-white/60">
            分析结论仅作健康参考，不替代执业医师的诊断与处方。
          </p>

          <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-white/10 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-20 -left-10 h-56 w-56 rounded-full bg-cyan-300/20 blur-3xl" />
        </aside>

        {/* 表单区 */}
        <section className="flex flex-col justify-center p-8 sm:p-12">
          <h3 className="text-2xl font-bold tracking-tight text-slate-900">欢迎登录</h3>
          <p className="mt-1.5 text-sm text-slate-500">智康云健康管理系统</p>

          <form onSubmit={submit} className="mt-8 space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-slate-600">账号</span>
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 transition focus-within:border-sky-400 focus-within:ring-4 focus-within:ring-sky-100">
                <UserRound className="h-4 w-4 text-slate-400" />
                <input
                  value={account}
                  onChange={(e) => setAccount(e.target.value)}
                  autoComplete="username"
                  placeholder="请输入账号"
                  className="h-11 flex-1 bg-transparent text-sm outline-none placeholder:text-slate-400"
                />
              </div>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-slate-600">密码</span>
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 transition focus-within:border-sky-400 focus-within:ring-4 focus-within:ring-sky-100">
                <Lock className="h-4 w-4 text-slate-400" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  placeholder="请输入密码"
                  className="h-11 flex-1 bg-transparent text-sm outline-none placeholder:text-slate-400"
                />
              </div>
            </label>

            {error && (
              <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-600">{error}</p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-600 to-cyan-500 text-sm font-semibold text-white shadow-lg shadow-sky-500/25 transition hover:brightness-105 active:scale-[0.99] disabled:opacity-60"
            >
              {loading ? "登录中…" : "登录"}
              {!loading && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>

          <p className="mt-6 text-xs text-slate-400">
            还没有账号？
            <Link to="/register" className="cursor-pointer text-sky-600">
              立即注册
            </Link>
            <span className="mx-2 text-slate-300">|</span>
            {/* 医生端是独立账号体系，仍由旧版前端承载（docs/00 §5 灰度分流） */}
            <a href="/doctor/login" className="cursor-pointer text-sky-600">
              我是医生
            </a>
          </p>
        </section>
      </div>
    </div>
  );
};
