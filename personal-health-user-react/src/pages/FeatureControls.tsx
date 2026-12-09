import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { authStore } from "../services/http";

export const control = "rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 disabled:opacity-50";
export const action = "rounded-xl bg-sky-700 px-4 py-2 text-sm font-medium text-white hover:bg-sky-800 disabled:opacity-50";
export const card = "ph-card p-4 sm:p-6";

export function SignedIn({ children }: { children: ReactNode }) {
  if (authStore.token) return children;
  return <div className={card}><Link className="text-sky-700 underline" to="/login">登录</Link>后使用此功能。</div>;
}

export function Feedback({ busy, error }: { busy?: boolean; error?: string }) {
  return <>
    {busy && <p role="status" className="text-sm text-slate-500">正在加载…</p>}
    {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
  </>;
}

export function useLoad<T>(load: () => Promise<T>) {
  const [state, setState] = useState<{ data?: T; error?: string; busy: boolean }>({ busy: true });
  useEffect(() => {
    let live = true;
    setState({ busy: true });
    void load().then(
      (data) => { if (live) setState({ data, busy: false }); },
      (error: Error) => { if (live) setState({ error: error.message, busy: false }); },
    );
    return () => { live = false; };
  }, [load]);
  return state;
}
