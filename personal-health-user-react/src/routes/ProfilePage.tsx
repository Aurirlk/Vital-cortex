import React, { useEffect, useState } from "react";
import { Bell, LogOut, ShieldCheck, UserRound } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { PageHeader } from "../components/PageHeader";
import { useHealthData } from "../context/HealthDataContext";
import { healthApi } from "../services/healthApi";

/**
 * 个人中心（合并旧 UserProfile + UserSettings）
 * 语义基线：所有字段来自后端，不再展示任何写死的示例信息。
 *   - 基本信息：GET /user/info（UserVO：userAccount / userName / userEmail），保存走 PUT /user/update
 *   - 安全设置：PUT /user/updatePwd { oldPwd, newPwd }
 *   - 通知偏好：GET/PUT /user/settings 的 notification 段
 *   - 退出登录：POST /user/logout（服务端递增会话版本）
 */
const TABS = [
  { id: "info", label: "基本信息" },
  { id: "security", label: "安全设置" },
  { id: "notify", label: "通知偏好" },
] as const;

type TabId = (typeof TABS)[number]["id"];

const NOTIFY_FIELDS: Array<{ key: string; label: string }> = [
  { key: "systemNotify", label: "系统通知" },
  { key: "healthRemind", label: "健康提醒" },
  { key: "aiChatNotify", label: "AI 对话通知" },
  { key: "appointmentRemind", label: "复诊提醒" },
  { key: "orderNotify", label: "订单通知" },
];

interface NotifyState {
  [key: string]: boolean;
}

export const ProfilePage: React.FC = () => {
  const navigate = useNavigate();
  const { me, refresh } = useHealthData();
  const [tab, setTab] = useState<TabId>("info");

  // 基本信息
  const [userName, setUserName] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [infoSaving, setInfoSaving] = useState(false);

  // 安全设置
  const [oldPwd, setOldPwd] = useState("");
  const [newPwd, setNewPwd] = useState("");
  const [confirmPwd, setConfirmPwd] = useState("");
  const [pwdMsg, setPwdMsg] = useState<string | null>(null);
  const [pwdSaving, setPwdSaving] = useState(false);

  // 通知偏好
  const [notify, setNotify] = useState<NotifyState>({});
  const [notifyMsg, setNotifyMsg] = useState<string | null>(null);
  const [notifySaving, setNotifySaving] = useState(false);

  useEffect(() => {
    setUserName(me.data?.userName ?? "");
    setUserEmail(me.data?.userEmail ?? "");
  }, [me.data]);

  useEffect(() => {
    if (tab !== "notify") return;
    let alive = true;
    healthApi
      .getSettings()
      .then((settings) => {
        if (!alive) return;
        const n = (settings.notification ?? {}) as Record<string, unknown>;
        const next: NotifyState = {};
        for (const f of NOTIFY_FIELDS) next[f.key] = n[f.key] !== false;
        setNotify(next);
      })
      .catch((err: unknown) => {
        if (!alive) return;
        setNotifyMsg((err as Error).message || "设置加载失败");
      });
    return () => {
      alive = false;
    };
  }, [tab]);

  const saveInfo = async () => {
    setInfoSaving(true);
    setInfoMsg(null);
    try {
      await healthApi.updateProfile({
        userAccount: me.data?.userAccount,
        userName: userName.trim(),
        userEmail: userEmail.trim(),
      });
      refresh("me");
      setInfoMsg("已保存");
    } catch (err) {
      setInfoMsg((err as Error).message || "保存失败");
    } finally {
      setInfoSaving(false);
    }
  };

  const savePassword = async () => {
    if (!oldPwd || !newPwd) {
      setPwdMsg("请填写原密码与新密码");
      return;
    }
    if (newPwd !== confirmPwd) {
      setPwdMsg("两次输入的新密码不一致");
      return;
    }
    setPwdSaving(true);
    setPwdMsg(null);
    try {
      await healthApi.updatePassword(oldPwd, newPwd);
      setPwdMsg("密码已修改，其他设备的登录状态已失效，请重新登录");
      setOldPwd("");
      setNewPwd("");
      setConfirmPwd("");
    } catch (err) {
      setPwdMsg((err as Error).message || "修改失败");
    } finally {
      setPwdSaving(false);
    }
  };

  const saveNotify = async () => {
    setNotifySaving(true);
    setNotifyMsg(null);
    try {
      await healthApi.updateSettings({ notification: notify });
      setNotifyMsg("已保存");
    } catch (err) {
      setNotifyMsg((err as Error).message || "保存失败");
    } finally {
      setNotifySaving(false);
    }
  };

  const logout = async () => {
    await healthApi.logout();
    navigate("/login");
  };

  return (
    <div className="space-y-10">
      <PageHeader eyebrow="账户" title="个人中心" description="管理您的账户资料、安全与通知设置。" />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="ph-card ph-card--raised self-start p-6 text-center">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-sky-100 to-cyan-100 text-sky-700">
            <UserRound className="h-9 w-9" />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-slate-900">
            {me.data?.userName || "未登录"}
          </h2>
          <p className="mt-1 text-xs text-slate-500">{me.data?.userAccount || "—"}</p>

          <button
            type="button"
            onClick={() => void logout()}
            className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 py-2.5 text-sm text-slate-600 transition hover:border-rose-200 hover:text-rose-600"
          >
            <LogOut className="h-4 w-4" />
            退出登录
          </button>
        </aside>

        <section className="ph-card ph-card--raised">
          <div className="flex gap-1 border-b border-slate-100 px-4 pt-3">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`relative px-4 py-2.5 text-sm font-medium transition-colors ${
                  tab === t.id ? "text-sky-700" : "text-slate-500 hover:text-slate-800"
                }`}
              >
                {t.label}
                {tab === t.id && (
                  <span className="absolute inset-x-3 -bottom-px h-0.5 rounded-full bg-sky-600" />
                )}
              </button>
            ))}
          </div>

          <div className="p-6 sm:p-8">
            {tab === "info" && (
              <div className="space-y-5">
                <div>
                  <p className="text-xs text-slate-500">账号</p>
                  <p className="mt-1.5 rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-500">
                    {me.data?.userAccount || "—"}
                  </p>
                </div>

                <label className="block">
                  <span className="text-xs text-slate-500">昵称</span>
                  <input
                    value={userName}
                    onChange={(e) => setUserName(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-800 outline-none focus:border-sky-400"
                  />
                </label>

                <label className="block">
                  <span className="text-xs text-slate-500">邮箱</span>
                  <input
                    value={userEmail}
                    onChange={(e) => setUserEmail(e.target.value)}
                    type="email"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-800 outline-none focus:border-sky-400"
                  />
                </label>

                {infoMsg && <p className="text-xs text-slate-500">{infoMsg}</p>}

                <button
                  type="button"
                  disabled={infoSaving}
                  onClick={() => void saveInfo()}
                  className="rounded-xl bg-sky-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-sky-700 disabled:opacity-60"
                >
                  {infoSaving ? "保存中…" : "保存资料"}
                </button>
              </div>
            )}

            {tab === "security" && (
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <ShieldCheck className="h-5 w-5 text-sky-600" />
                  <div>
                    <p className="text-sm font-medium text-slate-800">修改登录密码</p>
                    <p className="text-xs text-slate-400">修改后所有设备需重新登录</p>
                  </div>
                </div>

                <label className="block">
                  <span className="text-xs text-slate-500">原密码</span>
                  <input
                    type="password"
                    value={oldPwd}
                    onChange={(e) => setOldPwd(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-sky-400"
                  />
                </label>
                <label className="block">
                  <span className="text-xs text-slate-500">新密码</span>
                  <input
                    type="password"
                    value={newPwd}
                    onChange={(e) => setNewPwd(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-sky-400"
                  />
                </label>
                <label className="block">
                  <span className="text-xs text-slate-500">确认新密码</span>
                  <input
                    type="password"
                    value={confirmPwd}
                    onChange={(e) => setConfirmPwd(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-sky-400"
                  />
                </label>

                {pwdMsg && <p className="text-xs text-slate-500">{pwdMsg}</p>}

                <button
                  type="button"
                  disabled={pwdSaving}
                  onClick={() => void savePassword()}
                  className="rounded-xl bg-sky-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-sky-700 disabled:opacity-60"
                >
                  {pwdSaving ? "提交中…" : "修改密码"}
                </button>
              </div>
            )}

            {tab === "notify" && (
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <Bell className="h-5 w-5 text-sky-600" />
                  <p className="text-sm font-medium text-slate-800">通知偏好</p>
                </div>

                {NOTIFY_FIELDS.map((f) => (
                  <label
                    key={f.key}
                    className="flex items-center justify-between rounded-xl border border-slate-100 px-4 py-3.5 text-sm text-slate-700"
                  >
                    {f.label}
                    <input
                      type="checkbox"
                      checked={notify[f.key] ?? true}
                      onChange={(e) =>
                        setNotify((prev) => ({ ...prev, [f.key]: e.target.checked }))
                      }
                      className="h-4 w-4 accent-sky-600"
                    />
                  </label>
                ))}

                {notifyMsg && <p className="text-xs text-slate-500">{notifyMsg}</p>}

                <button
                  type="button"
                  disabled={notifySaving}
                  onClick={() => void saveNotify()}
                  className="rounded-xl bg-sky-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-sky-700 disabled:opacity-60"
                >
                  {notifySaving ? "保存中…" : "保存偏好"}
                </button>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
