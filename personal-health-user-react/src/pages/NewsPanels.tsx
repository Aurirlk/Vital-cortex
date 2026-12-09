import { useCallback, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import type { NewsItem, NewsSaveItem } from "../services/apiContract";
import { API_BASE } from "../services/http";
import { healthApi } from "../services/healthApi";
import { action, card, control, Feedback, useLoad } from "./FeatureControls";

export function coverUrl(cover?: string) {
  if (!cover?.trim()) return "/default-product.svg";
  return /^https?:\/\//i.test(cover) ? cover : `${API_BASE}/file/getFile?fileName=${encodeURIComponent(cover)}`;
}

function newsText(html = "") {
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc.querySelectorAll("script, style").forEach((node) => node.remove());
  doc.querySelectorAll("p,br,li,h1,h2,h3,div").forEach((node) => node.append("\n"));
  return doc.body.textContent?.trim();
}

const nameOf = (item: NewsItem) => item.title || item.name || "资讯";

export function NewsList({ saved = false }: { saved?: boolean }) {
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const size = 12;
  const items = useLoad(useCallback(() => saved
    ? healthApi.getMySavedNews({ current: page, size })
    : healthApi.getNews({ current: page, size }), [saved, page, revision]));

  async function remove(id: number) {
    setBusy(true);
    setError("");
    try {
      await healthApi.toggleNewsSave(id);
      if (page > 1 && items.data?.length === 1) setPage(page - 1);
      setRevision((n) => n + 1);
    } catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  }

  return <section className={`${card} space-y-4`}>
    <h2 className="text-lg font-semibold">{saved ? "我的收藏" : "健康资讯"}</h2>
    <Feedback busy={busy || items.busy} error={error || items.error} />
    {items.data?.length === 0 && <p>{saved ? "还没有收藏。" : "暂无健康资讯。"}</p>}
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {items.data?.map((item) => {
        const id = saved ? (item as NewsSaveItem).newsId : item.id;
        return <article className="overflow-hidden rounded-2xl border bg-white" key={item.id}>
          <Link to={`/news/${id}?${new URLSearchParams({ name: item.name ?? nameOf(item) })}`}
            state={{ item: { ...item, id } }}>
            <img src={coverUrl(item.cover)} alt="" className="h-36 w-full object-cover" />
            <div className="space-y-1 p-3">
              <h3 className="font-medium text-sky-800">{nameOf(item)}</h3>
              <p className="text-xs text-slate-500">{item.tagName} {(saved ? (item as NewsSaveItem).newsCreateTime : item.publishedAt ?? item.createTime)?.slice(0, 10)}</p>
            </div>
          </Link>
          {saved && <button className={`${control} mb-3 ml-3`} disabled={busy} onClick={() => void remove(id)}>取消收藏</button>}
        </article>;
      })}
    </div>
    <div className="flex gap-2">
      {page > 1 && <button className={control} onClick={() => setPage(page - 1)}>上一页</button>}
      {items.data?.length === size && <button className={control} onClick={() => setPage(page + 1)}>下一页</button>}
    </div>
  </section>;
}

export function NewsDetailPanel() {
  const { id } = useParams();
  const { state, search } = useLocation();
  const fromList = (state as { item?: NewsItem } | null)?.item;
  const name = new URLSearchParams(search).get("name") || undefined;
  const detail = useLoad(useCallback(async () => {
    if (String(fromList?.id) === id) return fromList;
    for (let current = 1; current <= 20; current++) {
      const rows = await healthApi.getNews({ name, current, size: 100 });
      const match = rows.find((item) => String(item.id) === id);
      if (match || rows.length < 100) return match;
    }
    throw new Error("资讯暂时无法定位，请从资讯列表打开");
  }, [fromList, name, id]));
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const saved = useLoad(useCallback(async () => {
    for (let current = 1; current <= 20; current++) {
      const rows = await healthApi.getMySavedNews({ current, size: 100 });
      if (rows.some((item) => String(item.newsId) === id)) return true;
      if (rows.length < 100) return false;
    }
    throw new Error("无法确认此资讯的收藏状态");
  }, [id, revision]));

  return <article className={`${card} mx-auto max-w-3xl space-y-4`}>
    <Link className="text-sm text-sky-800 underline" to="/#news-list">返回首页</Link>
    <Feedback busy={busy || detail.busy || saved.busy} error={error || detail.error || saved.error} />
    {!detail.busy && !detail.error && !detail.data && <p>找不到这条资讯。</p>}
    {detail.data && <>
      <h1 className="text-2xl font-semibold">{nameOf(detail.data)}</h1>
      <img src={coverUrl(detail.data.cover)} alt="" className="max-h-80 w-full rounded-2xl object-cover" />
      <button className={action} disabled={busy || saved.data === undefined} onClick={async () => {
        setBusy(true);
        setError("");
        try { await healthApi.toggleNewsSave(Number(id)); setRevision((n) => n + 1); }
        catch (err) { setError((err as Error).message); }
        finally { setBusy(false); }
      }}>{saved.data ? "取消收藏" : "收藏"}</button>
      <div className="whitespace-pre-line break-words leading-relaxed text-slate-700">{newsText(detail.data.content ?? detail.data.summary)}</div>
    </>}
  </article>;
}
