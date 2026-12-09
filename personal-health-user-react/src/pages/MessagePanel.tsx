import { useCallback, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { MessageItem } from "../services/apiContract";
import { healthApi } from "../services/healthApi";
import { notificationRoute } from "../services/ws";
import { action, card, control, Feedback, useLoad } from "./FeatureControls";

export function MessagePanel({ notificationVersion, refreshUnread }: {
  notificationVersion: number; refreshUnread: () => void;
}) {
  const [type, setType] = useState<number | null>(null);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<MessageItem>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const types = useLoad(healthApi.getMessageTypes);
  const messages = useLoad(useCallback(() => healthApi.getMessages({
    ...(type === null ? {} : { messageType: type }), current: page, size: 12,
  }), [type, page, notificationVersion]));
  const navigate = useNavigate();

  async function mutate(operation: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await operation();
      refreshUnread();
    } catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  }

  async function open(item: MessageItem) {
    setSelected(item);
    if (!item.isRead) await mutate(() => healthApi.readNotification(item.id));
    if (item.linkUrl) navigate(notificationRoute(item.linkUrl));
  }

  return <div className="space-y-4">
    <h1 className="text-xl font-semibold">消息中心</h1>
    <div className="grid gap-4 sm:grid-cols-[11rem_minmax(0,1fr)]">
      <aside className={`${card} space-y-2`}>
        <Feedback {...types} />
        {[{ type: null, detail: "全部" }, ...(types.data ?? [])].map((entry) => (
          <button key={entry.type ?? "all"} className={`${type === entry.type ? action : control} w-full text-left`} aria-pressed={type === entry.type}
            onClick={() => { setType(entry.type); setPage(1); setSelected(undefined); }}>{entry.detail}</button>
        ))}
      </aside>
      <section className={`${card} space-y-3`}>
        <div className="flex flex-wrap gap-2">
          <button className={action} disabled={busy} onClick={() => void mutate(healthApi.readAllNotifications)}>全部标为已读</button>
          <button className={control} disabled={busy} onClick={() => {
            if (window.confirm("确认清空消息？")) void mutate(async () => {
              await healthApi.clearMessages(); setPage(1); setSelected(undefined);
            });
          }}>清空消息</button>
        </div>
        <Feedback busy={messages.busy || busy} error={error || messages.error} />
        {messages.data?.length === 0 && <p>暂无消息。</p>}
        {messages.data?.map((item) => <article className="space-y-1 border-b pb-3" key={item.id}>
          <button className="w-full break-words text-left font-medium text-sky-800 disabled:opacity-50" disabled={busy}
            onClick={() => void open(item)}>{!item.isRead && "● "}{item.title || item.content || "通知"}</button>
          <p className="text-xs text-slate-500">{item.createTime}</p>
          {selected?.id === item.id && <p className="whitespace-pre-wrap break-words text-sm">{item.content || item.evaluationsContent}</p>}
        </article>)}
        <div className="flex gap-2">
          {page > 1 && <button className={control} onClick={() => setPage(page - 1)}>上一页</button>}
          {messages.data?.length === 12 && <button className={control} onClick={() => setPage(page + 1)}>下一页</button>}
        </div>
      </section>
    </div>
  </div>;
}
