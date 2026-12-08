import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Activity, ArrowRight, Lock, Mail, ShieldCheck, UserRound } from "lucide-react";
import { healthApi } from "../services/healthApi";

/**
 * 注册页
 * 语义基线：与旧 views/register/Register.vue 一致 ——
 * POST /user/register { userAccount, userPwd, userName, userEmail? }。
 * 账号 / 昵称 / 密码 / 确认密码四项必填，邮箱选填。
 */
export const RegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const [account, setAccount] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!account.trim() || !name.trim() || !password) {
      setError("账号、昵称与密码均为必填");
      return;
    }
    if (password !== confirm) {
      setError("两次输入的密码不一致");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await healthApi.register({
        userAccount: account.trim(),
        userPwd: password,
        userName: name.trim(),
        userEmail: email.trim() || undefined,
      });
      navigate("/login");
    } catch (err) {
      setError((err as Error).message || "注册失败，请重试");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="ph-aurora flex min-h-screen items-center justify-center px-4 py-12">
      <div className="grid w-full max-w-5xl grid-cols-1 overflow-hidden rounded-[28px] border border-slate-200/70 bg-white shadow-[0_32px_80px_-40px_rgba(2,132,199,0.35)] lg:grid-cols-2">
        <aside className="relative hidden flex-col justify-between bg-gradient-to-br from-sky-600 via-sky-500 to-cyan-500 p-12 text-white lg:flex">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15 backdrop-blur">
              <Activity className="h-6 w-6" />
            </span>
            <span className="text-lg font-semibold tracking-tight">智康云</span>
          </div>

          <div>
            <h2 className="text-[32px] font-bold leading-[1.25]">
              创建您的
              <br />
              个人健康档案
            </h2>
            <ul className="mt-8 space-y-4 text-sm text-white/85">
              {["体征记录与随访打卡", "化验单异常项提纯", "AI 问诊与健康知识问答"].map((t) => (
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
        </aside>

        <section className="flex flex-col justify-center p-8 sm:p-12">
          <h3 className="text-2xl font-bold tracking-tight text-slate-900">注册账号</h3>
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
              <span className="mb-1.5 block text-xs font-medium text-slate-600">昵称</span>
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 transition focus-within:border-sky-400 focus-within:ring-4 focus-within:ring-sky-100">
                <UserRound className="h-4 w-4 text-slate-400" />
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="请输入昵称"
                  className="h-11 flex-1 bg-transparent text-sm outline-none placeholder:text-slate-400"
                />
              </div>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-slate-600">邮箱（选填）</span>
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 transition focus-within:border-sky-400 focus-within:ring-4 focus-within:ring-sky-100">
                <Mail className="h-4 w-4 text-slate-400" />
                <input
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  type="email"
                  placeholder="请输入邮箱"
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
                  autoComplete="new-password"
                  placeholder="请输入密码"
                  className="h-11 flex-1 bg-transparent text-sm outline-none placeholder:text-slate-400"
                />
              </div>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-slate-600">确认密码</span>
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 transition focus-within:border-sky-400 focus-within:ring-4 focus-within:ring-sky-100">
                <Lock className="h-4 w-4 text-slate-400" />
                <input
                  type="password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  autoComplete="new-password"
                  placeholder="请再次输入密码"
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
              {loading ? "注册中…" : "注册"}
              {!loading && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>

          <p className="mt-6 text-xs text-slate-400">
            已有账号？
            <Link to="/login" className="cursor-pointer text-sky-600">
              返回登录
            </Link>
          </p>
        </section>
      </div>
    </div>
  );
};
