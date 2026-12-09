import React, { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { DataAgentPanel } from "../pages/DataAgentPanel";
import { control, SignedIn } from "../pages/FeatureControls";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUp, Bot, Loader2, MessageSquarePlus, Square, Trash2, UserRound } from "lucide-react";
import { streamChat } from "../services/sse";
import { API_BASE } from "../services/http";
import { healthApi, type AiConversation } from "../services/healthApi";

/* ============================================================================
 * AI 对话页（React）
 *
 * 语义基线：对应旧 views/user/Assistant.vue —— 三种提问模式决定后端角色与开关：
 *   症状查询 search     → role=doctor            enableWebSearch=true  enableKnowledgeBase=false
 *   用药咨询 drug       → role=consultant        enableWebSearch=false enableKnowledgeBase=false
 *   健康知识 knowledge  → role=general_assistant enableKnowledgeBase=true enableWebSearch=false
 *                        并先调 /ai/keywords/extract 抽关键词（失败不影响主链路）
 * 且旧端固定 enableHealthData=false —— 助手不读用户健康数据，**不得擅自改成 true**。
 *
 * 会话：使用后端 /ai/conversations（旧 AiAnalysis.vue 的做法），可切换/删除。
 * 时延：流式逐帧回调写入 ref 缓冲，rAF 每帧最多渲染一次。
 * ==========================================================================*/

type ChatMode = "search" | "drug" | "knowledge";

const MODES: Array<{ id: ChatMode; label: string; hint: string; prompt: string }> = [
  { id: "search", label: "症状查询", hint: "联网检索", prompt: "我最近有些不舒服，想查一下相关健康知识" },
  { id: "drug", label: "用药咨询", hint: "药师角色", prompt: "我想咨询一下用药问题" },
  { id: "knowledge", label: "健康知识", hint: "知识库", prompt: "我想了解一些健康养生知识" },
];

interface ChatMsg {
  id: string;
  role: "user" | "assistant";
  content: string;
  streaming?: boolean;
  error?: boolean;
}

export const ChatPage: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const data = params.get("mode") === "data";
  return <div className="space-y-4">
    <nav aria-label="AI 对话功能" className="flex gap-2">
      <button type="button" className={control} aria-pressed={!data} onClick={() => setParams({})}>健康助手</button>
      <button type="button" className={control} aria-pressed={data} onClick={() => setParams({ mode: "data" })}>数据查询</button>
    </nav>
    {data ? <SignedIn><DataAgentPanel /></SignedIn> : <AssistantChat />}
  </div>;
};

const AssistantChat: React.FC = () => {
  const [mode, setMode] = useState<ChatMode>("knowledge");
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [conversations, setConversations] = useState<AiConversation[]>([]);
  const [convLoading, setConvLoading] = useState(false);

  const conversationId = useRef<number | undefined>(undefined);
  const abortRef = useRef<AbortController | null>(null);
  const bufferRef = useRef("");
  const rafRef = useRef<number | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  const flush = useCallback((id: string) => {
    if (rafRef.current !== null) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      const text = bufferRef.current;
      setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, content: text } : m)));
    });
  }, []);

  const scrollToBottom = useCallback((smooth = true) => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: smooth ? "smooth" : "auto" });
  }, []);

  const loadConversations = useCallback(async () => {
    setConvLoading(true);
    try {
      setConversations(await healthApi.getConversations());
    } catch {
      setConversations([]);
    } finally {
      setConvLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadConversations();
  }, [loadConversations]);
  useEffect(() => () => {
    abortRef.current?.abort();
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
  }, []);

  const openConversation = async (id: number) => {
    try {
      const records = await healthApi.getConversationMessages(id);
      conversationId.current = id;
      setMessages(
        records.map((r) => ({
          id: `r-${r.id}`,
          role: r.role === "user" ? "user" : "assistant",
          content: r.content,
        }))
      );
      scrollToBottom(false);
    } catch (err) {
      setMessages([
        { id: `err-${Date.now()}`, role: "assistant", content: (err as Error).message, error: true },
      ]);
    }
  };

  const startNew = () => {
    conversationId.current = undefined;
    setMessages([]);
  };

  const removeConversation = async (id: number) => {
    try {
      await healthApi.deleteConversation(id);
      if (conversationId.current === id) startNew();
      void loadConversations();
    } catch {
      /* 忽略：列表下次刷新会纠正 */
    }
  };

  const send = useCallback(
    async (text: string) => {
      const content = text.trim();
      if (!content || busy) return;

      const userMsg: ChatMsg = { id: `u-${Date.now()}`, role: "user", content };
      const aiId = `a-${Date.now()}`;
      const aiMsg: ChatMsg = { id: aiId, role: "assistant", content: "", streaming: true };

      setMessages((prev) => [...prev, userMsg, aiMsg]);
      setInput("");
      setBusy(true);
      bufferRef.current = "";

      const controller = new AbortController();
      abortRef.current = controller;

      /* 与旧 Assistant.buildRequestBody 完全一致的语义 */
      const body: Record<string, unknown> = { message: content, enableHealthData: false };
      if (mode === "search") {
        body.role = "doctor";
        body.enableWebSearch = true;
        body.enableKnowledgeBase = false;
      } else if (mode === "drug") {
        body.role = "consultant";
        body.enableWebSearch = false;
        body.enableKnowledgeBase = false;
      } else {
        body.role = "general_assistant";
        body.enableKnowledgeBase = true;
        body.enableWebSearch = false;
        const keywords = await healthApi.extractKeywords(content);
        if (keywords.length) body.keywords = keywords;
      }
      if (conversationId.current) body.conversationId = conversationId.current;

      await streamChat("/ai/chat/stream", body, {
        signal: controller.signal,
        onChunk: (chunk) => {
          bufferRef.current += chunk;
          flush(aiId);
        },
        onDone: ({ conversationId: cid }) => {
          if (cid) conversationId.current = cid;
          if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
          setMessages((prev) =>
            prev.map((m) =>
              m.id === aiId ? { ...m, content: bufferRef.current, streaming: false } : m
            )
          );
          setBusy(false);
          scrollToBottom();
          void loadConversations();
        },
        onError: (msg) => {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === aiId
                ? {
                    ...m,
                    content: bufferRef.current || `回复失败：${msg}`,
                    streaming: false,
                    error: !bufferRef.current,
                  }
                : m
            )
          );
          setBusy(false);
        },
      });
      setBusy(false);
    },
    [busy, flush, loadConversations, mode, scrollToBottom]
  );

  const stop = () => {
    abortRef.current?.abort();
    setBusy(false);
  };

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-[22px] font-semibold tracking-tight text-slate-900">AI 对话</h1>
        <p className="mt-1 text-sm text-slate-500">
          选择提问模式后提问。助手不会读取您的健康数据，答案仅作参考，不替代医生面诊。
        </p>
      </header>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
        {/* 会话列表：后端 /ai/conversations */}
        <aside className="ph-card ph-card--raised p-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-800">历史会话</span>
            <button
              type="button"
              onClick={startNew}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-sky-600 hover:bg-sky-50"
            >
              <MessageSquarePlus className="h-3.5 w-3.5" />
              新对话
            </button>
          </div>

          <div className="mt-3 space-y-1.5">
            {convLoading && <p className="text-xs text-slate-400">加载中…</p>}
            {!convLoading && conversations.length === 0 && (
              <p className="text-xs text-slate-400">还没有会话，提问后会自动创建。</p>
            )}
            {conversations.map((c) => (
              <div
                key={c.id}
                className={`group flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs transition ${
                  conversationId.current === c.id
                    ? "bg-sky-50 text-sky-700"
                    : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                <button
                  type="button"
                  onClick={() => void openConversation(c.id)}
                  className="min-w-0 flex-1 truncate text-left"
                  title={c.title || `会话 #${c.id}`}
                >
                  {c.title || `会话 #${c.id}`}
                </button>
                <button
                  type="button"
                  onClick={() => void removeConversation(c.id)}
                  className="opacity-0 transition group-hover:opacity-100 hover:text-rose-600"
                  aria-label="删除会话"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </aside>

        <div className="ph-card ph-card--raised overflow-hidden">
          {/* 模式切换：决定后端角色与联网/知识库开关 */}
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 px-4 py-3 sm:px-6">
            {MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                  mode === m.id
                    ? "border-sky-400 bg-sky-50 text-sky-700"
                    : "border-slate-200 bg-white text-slate-600 hover:border-sky-200"
                }`}
              >
                {m.label}
                <span className="ml-1 text-[10px] text-slate-400">{m.hint}</span>
              </button>
            ))}
          </div>

          <div ref={listRef} className="h-[min(56vh,520px)] space-y-4 overflow-y-auto px-4 py-5 sm:px-6">
            {messages.length === 0 && (
              <div className="space-y-3 py-8 text-center">
                <p className="text-sm text-slate-500">选择模式后开始提问</p>
                <div className="flex flex-wrap justify-center gap-2">
                  {MODES.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setMode(m.id);
                        void send(m.prompt);
                      }}
                      className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-600 transition hover:border-sky-300 hover:text-sky-700"
                    >
                      {m.prompt}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((m) => (
              <MessageBubble key={m.id} msg={m} />
            ))}
          </div>

          <div className="border-t border-slate-100 bg-white/70 p-3 sm:p-4">
            <div className="flex items-end gap-2 rounded-2xl border border-slate-200 bg-white p-2 focus-within:border-sky-300 focus-within:ring-2 focus-within:ring-sky-100">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void send(input);
                  }
                }}
                rows={1}
                placeholder="描述您的情况…"
                className="max-h-32 flex-1 resize-none bg-transparent px-2 py-2 text-sm text-slate-800 outline-none placeholder:text-slate-400"
              />
              {busy ? (
                <button
                  type="button"
                  onClick={stop}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 transition hover:bg-slate-200"
                  title="停止生成"
                >
                  <Square className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void send(input)}
                  disabled={!input.trim()}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-600 text-white transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:bg-slate-200"
                  title="发送"
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
              )}
            </div>
            <p className="mt-2 px-1 text-[11px] text-slate-400">
              回车发送，Shift + 回车换行 · 接口基址 {API_BASE}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

const MessageBubble: React.FC<{ msg: ChatMsg }> = ({ msg }) => {
  const isUser = msg.role === "user";
  return (
    <AnimatePresence initial={false}>
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18 }}
        className={`flex gap-2.5 ${isUser ? "flex-row-reverse" : ""}`}
      >
        <span
          className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
            isUser
              ? "bg-slate-100 text-slate-500"
              : "bg-gradient-to-br from-sky-500 to-cyan-400 text-white"
          }`}
        >
          {isUser ? <UserRound className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
        </span>
        <div
          className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
            isUser
              ? "bg-sky-600 text-white"
              : msg.error
                ? "border border-rose-200 bg-rose-50 text-rose-700"
                : "bg-slate-50 text-slate-800"
          }`}
        >
          {msg.content ? (
            <p className="whitespace-pre-wrap break-words">{msg.content}</p>
          ) : (
            <span className="flex items-center gap-2 text-slate-400">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              正在分析…
            </span>
          )}
          {msg.streaming && msg.content && (
            <span className="ml-0.5 inline-block h-4 w-[2px] translate-y-0.5 animate-pulse bg-sky-500 align-middle" />
          )}
        </div>
      </motion.div>
    </AnimatePresence>
  );
};
