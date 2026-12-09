import { useCallback, useEffect, useRef, useState } from "react";
import type { DataAgentMessage, DataAgentResult, DataAgentStep } from "../services/apiContract";
import { streamDataAgent, upsertStep } from "../services/dataAgentApi";
import { healthApi } from "../services/healthApi";
import { action, card, control, Feedback, useLoad } from "./FeatureControls";

export function DataAgentPanel() {
  const [question, setQuestion] = useState("");
  const [enableReport, setEnableReport] = useState(true);
  const [requested, setRequested] = useState("");
  const [revision, setRevision] = useState(0);
  const [selected, setSelected] = useState("");
  const [editing, setEditing] = useState<string>();
  const [title, setTitle] = useState("");
  const [history, setHistory] = useState<DataAgentMessage[]>([]);
  const [steps, setSteps] = useState<DataAgentStep[]>([]);
  const [result, setResult] = useState<DataAgentResult>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const presets = useLoad(healthApi.getDataAgentPresets);
  const sessions = useLoad(useCallback(() => healthApi.getDataAgentSessions(), [revision]));
  const controller = useRef<AbortController | null>(null);

  useEffect(() => () => controller.current?.abort(), []);

  function reset(id = "") {
    setSelected(id);
    setRequested("");
    setEditing(undefined);
    setSteps([]);
    setResult(undefined);
    setHistory([]);
    setError("");
  }

  async function manage(operation: () => Promise<void>) {
    setBusy(true);
    setError("");
    try { await operation(); setRevision((n) => n + 1); }
    catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  }

  async function ask() {
    const text = question.trim();
    if (!text || controller.current || busy) return;
    const current = new AbortController();
    controller.current = current;
    setBusy(true);
    setError("");
    setRequested(text);
    setQuestion("");
    setResult(undefined);
    setSteps([]);
    try {
      const res = await streamDataAgent({ question: text, enableReport, sessionId: selected || undefined }, {
        signal: current.signal, onStep: (step) => setSteps((items) => upsertStep(items, step)),
      });
      if (current.signal.aborted) return;
      setResult(res);
      if (res.sessionId) {
        const id = String(res.sessionId);
        setSelected(id);
        setRevision((n) => n + 1);
      }
      setHistory((items) => [
        ...items,
        { id: `q-${Date.now()}`, role: "user", content: text },
        ...(res.success && res.answer ? [{ id: `a-${Date.now()}`, role: "assistant", content: res.answer }] : []),
      ]);
      setRequested("");
    } catch (err) {
      if (!current.signal.aborted) setError((err as Error).message);
    } finally {
      if (controller.current === current) {
        controller.current = null;
        setBusy(false);
      }
    }
  }

  return <div className="grid gap-4 lg:grid-cols-[16rem_minmax(0,1fr)]">
    <aside className={`${card} space-y-3`}>
      <h2 className="font-semibold">数据查询会话</h2>
      <div className="flex gap-2">
        <button className={control} disabled={busy} onClick={() => reset()}>新会话</button>
        <button className={control} disabled={busy || !sessions.data?.length} onClick={() => {
          if (window.confirm("确认清空所有数据查询会话？")) {
            void manage(async () => { await healthApi.clearDataAgentSessions(); reset(); });
          }
        }}>清空</button>
      </div>
      <Feedback {...sessions} />
      {sessions.data?.length === 0 && <p className="text-sm">暂无会话。</p>}
      {sessions.data?.map((row) => {
        const id = String(row.id);
        return <div className="space-y-1 border-b pb-2" key={id}>
          <button className={`${control} w-full break-words text-left`} aria-pressed={selected === id} disabled={busy}
            onClick={() => void manage(async () => { reset(id); setHistory(await healthApi.getDataAgentMessages(id)); })}>
            {row.title || `会话 ${id}`}
          </button>
          {editing === id ? <form className="flex gap-1" onSubmit={(e) => {
            e.preventDefault();
            if (title.trim()) void manage(async () => { await healthApi.renameDataAgentSession(id, title.trim()); setEditing(undefined); });
          }}>
            <input className={`${control} min-w-0 flex-1`} aria-label="新会话名称" value={title} onChange={(e) => setTitle(e.target.value)} />
            <button className={control} disabled={busy || !title.trim()}>保存</button>
            <button type="button" className={control} onClick={() => setEditing(undefined)}>取消</button>
          </form> : <div className="flex gap-1">
            <button className={control} disabled={busy} onClick={() => { setEditing(id); setTitle(row.title ?? ""); }}>重命名</button>
            <button className={control} disabled={busy} onClick={() => {
              if (window.confirm("确认删除此会话？")) void manage(async () => { await healthApi.deleteDataAgentSession(id); if (selected === id) reset(); });
            }}>删除</button>
          </div>}
        </div>;
      })}
    </aside>
    <section className={`${card} min-w-0 space-y-4`}>
      <p className="text-sm text-slate-600">查询本人账户中的健康记录。</p>
      <Feedback {...presets} />
      <div className="flex flex-wrap gap-2">{presets.data?.map((preset) =>
        <button key={preset} className={control} onClick={() => setQuestion(preset)}>{preset}</button>)}</div>
      {history.map((item) => <p className="whitespace-pre-wrap break-words rounded-xl bg-slate-50 p-3 text-sm" key={item.id}>
        <strong>{item.role === "user" ? "你" : "助手"}</strong> {item.content}
      </p>)}
      {requested && <p className="break-words text-sm">你 {requested}</p>}
      {steps.length > 0 && <ol className="space-y-1 text-sm text-slate-700">
        {steps.map((step) => <li key={step.step}>{step.title} · {({ RUNNING: "进行中", SUCCESS: "完成", FAILED: "失败" })[step.status]}
          {step.summary && ` · ${step.summary}`}</li>)}
      </ol>}
      {result && !result.success && <p role="status" className="rounded-xl bg-amber-50 p-3 text-sm">
        {result.message?.includes("未开启") ? "数据查询未开启" : (result.message || "数据查询未完成")}
      </p>}
      {result?.success && <div className="space-y-3">
        {result.report != null && <p className="whitespace-pre-wrap break-words">{String(result.report)}</p>}
        {!!result.rows?.length && <details><summary>查询结果（{result.rowCount ?? result.rows.length} 条）</summary>
          <pre className="max-h-72 overflow-auto rounded-xl bg-slate-50 p-3 text-xs">{JSON.stringify(result.rows, null, 2)}</pre>
        </details>}
        {result.sql && <details><summary>查询审计</summary><pre className="overflow-auto rounded-xl bg-slate-50 p-3 text-xs">{result.sql}</pre></details>}
      </div>}
      <Feedback busy={busy} error={error} />
      <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); void ask(); }}>
        <textarea className={`${control} w-full`} placeholder="输入要查询的问题" aria-label="数据查询问题"
          value={question} onChange={(e) => setQuestion(e.target.value)} />
        <label className="block text-sm"><input type="checkbox" checked={enableReport} onChange={(e) => setEnableReport(e.target.checked)} /> 生成分析报告</label>
        <div className="flex gap-2">
          <button className={action} disabled={busy || !question.trim()}>查询</button>
          {busy && controller.current && <button type="button" className={control} onClick={() => controller.current?.abort()}>停止</button>}
        </div>
      </form>
    </section>
  </div>;
}
