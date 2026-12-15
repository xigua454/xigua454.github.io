import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookMarked,
  Bot,
  BrainCircuit,
  CheckCircle2,
  CopyCheck,
  FileText,
  FileUp,
  GitBranch,
  Globe,
  Link2,
  MessageSquare,
  Pin,
  RotateCcw,
  Send,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import {
  INITIAL_KORA_DOCS,
  INITIAL_KORA_MESSAGES,
  KORA_QUICK_PROMPTS,
  simulateKoraReply,
  type KnowledgeDoc,
  type KoraEvidence,
  type KoraMessage,
} from '../data/koraChatData';

export const KoraChatWorkbench: React.FC = () => {
  const [mobileTab, setMobileTab] = useState<'chat' | 'docs' | 'trace'>('chat');
  const [docs, setDocs] = useState<KnowledgeDoc[]>(INITIAL_KORA_DOCS);
  const [pinnedDocId, setPinnedDocId] = useState<string | null>(null);
  const [messages, setMessages] = useState<KoraMessage[]>(INITIAL_KORA_MESSAGES);
  const [inputValue, setInputValue] = useState('');

  // Right panel state
  const [rightTab, setRightTab] = useState<'evidence' | 'memory'>('evidence');
  const [selectedMsgId, setSelectedMsgId] = useState<string>('msg-init-4');
  const [activeEvidenceIdx, setActiveEvidenceIdx] = useState<number | null>(1);

  // Three-tier memory state
  const [facts, setFacts] = useState<Record<string, string>>({
    订单号: 'ORD-20261214-8821',
    收货地址: '北京市海淀区中关村大街1号',
    关注品类: '生鲜冷链水果',
  });
  const [turnsSinceSummary, setTurnsSinceSummary] = useState<number>(4);
  const [incrementalSummary, setIncrementalSummary] = useState<string>(
    '【历史增量摘要 #1】用户已核对订单 ORD-20261214-8821 运输状态，明确关注生鲜水果签收破损赔付规则，暂未发起退单。',
  );
  const [summaryVersion, setSummaryVersion] = useState<number>(1);

  // Doc upload modal (MD5 dedup demo)
  const [docModalOpen, setDocModalOpen] = useState(false);
  const [newDocTitle, setNewDocTitle] = useState('2026_跨境保税退税规范.pdf');
  const [newDocType, setNewDocType] = useState<'PDF' | 'URL'>('PDF');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((curr) => (curr === msg ? null : curr)), 3200);
  };

  const pinnedDoc = useMemo(
    () => docs.find((d) => d.id === pinnedDocId) ?? null,
    [docs, pinnedDocId],
  );

  const selectedAssistantMsg = useMemo(() => {
    const found = messages.find((m) => m.id === selectedMsgId && m.role === 'assistant');
    if (found) return found;
    return [...messages].reverse().find((m) => m.role === 'assistant') ?? null;
  }, [messages, selectedMsgId]);

  const sendMessage = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;

    const now = new Date().toTimeString().slice(0, 8);
    const userMsg: KoraMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: now,
    };

    const replyData = simulateKoraReply(trimmed, pinnedDoc);
    const assistantId = `a-${Date.now() + 1}`;
    const assistantMsg: KoraMessage = {
      id: assistantId,
      role: 'assistant',
      timestamp: now,
      ...replyData,
    };

    setMessages((prev) => [...prev, userMsg, assistantMsg]);
    setSelectedMsgId(assistantId);
    setActiveEvidenceIdx(replyData.evidences?.[0]?.index ?? null);
    if (replyData.route === 'RAG 文档流') {
      setRightTab('evidence');
    }

    if (replyData.extractedFacts && replyData.extractedFacts.length > 0) {
      setFacts((prev) => {
        const next = { ...prev };
        for (const f of replyData.extractedFacts ?? []) {
          next[f.key] = f.value;
        }
        return next;
      });
    }

    // Increment 12-turn summary counter
    setTurnsSinceSummary((prev) => {
      const next = prev + 2;
      if (next >= 12) {
        setSummaryVersion((v) => v + 1);
        setIncrementalSummary(
          (old) =>
            `${old} → 合并最近 12 条消息：最新状态围绕「${trimmed.slice(0, 18)}」，已保留订单号与地址等关键事实。`,
        );
        showToast('已达到 12 条消息阈值：自动触发增量摘要合并，防止上下文溢出');
        return 2;
      }
      return next;
    });

    setInputValue('');
  };

  const handleSimulate12TurnSummary = () => {
    setSummaryVersion((v) => v + 1);
    setTurnsSinceSummary(2);
    setIncrementalSummary(
      `【历史增量摘要 #${summaryVersion + 1}】已将前 12 条历史对话压缩合并（Token 占用降低约 62%），核心事实「订单号=${facts['订单号'] ?? '无'}」「收货地址=${facts['收货地址'] ?? '无'}」已持久化保留。`,
    );
    setRightTab('memory');
    showToast('已模拟触发第 12 条消息阈值：增量摘要合并完成，Token 占用下降');
  };

  const handleIngestDoc = (duplicateDemo: boolean) => {
    if (duplicateDemo) {
      const target = docs[0];
      setDocs((prev) =>
        prev.map((d) => (d.id === target.id ? { ...d, reusedCount: d.reusedCount + 1 } : d)),
      );
      setDocModalOpen(false);
      showToast(
        `MD5 命中复用（${target.md5}）：《${target.title}》二次提问免重建索引，耗时 0ms`,
      );
      return;
    }

    const title = newDocTitle.trim() || '未命名知识文档.pdf';
    const dup = docs.find((d) => d.title === title);
    if (dup) {
      setDocs((prev) =>
        prev.map((d) => (d.id === dup.id ? { ...d, reusedCount: d.reusedCount + 1 } : d)),
      );
      setDocModalOpen(false);
      showToast(`检测到相同文档 MD5（${dup.md5}），已直接复用已有 Milvus 索引`);
      return;
    }

    const hash = Math.random().toString(16).slice(2, 10) + Date.now().toString(16).slice(-8);
    const created: KnowledgeDoc = {
      id: `doc-${Date.now()}`,
      title,
      sourceType: newDocType,
      md5: hash,
      chunkCount: 31,
      reusedCount: 0,
      indexedAt: '刚刚入库',
    };
    setDocs((prev) => [created, ...prev]);
    setPinnedDocId(created.id);
    setDocModalOpen(false);
    showToast(`已完成「${title}」解析切块与 Milvus 索引（MD5: ${hash}）`);
  };

  const handleResetChat = () => {
    setMessages(INITIAL_KORA_MESSAGES);
    setSelectedMsgId('msg-init-4');
    setActiveEvidenceIdx(1);
    setTurnsSinceSummary(4);
    setPinnedDocId(null);
    showToast('已重置 Kora 示例多轮会话');
  };

  const handleClickCitation = (msgId: string, idx: number) => {
    setSelectedMsgId(msgId);
    setActiveEvidenceIdx(idx);
    setRightTab('evidence');
    setMobileTab('trace');
  };

  // Render message content with clickable [1][2] badges and **bold** spans
  const renderRichContent = (msg: KoraMessage) => {
    const parts = msg.content.split(/(\[\d+\]|\*\*[^*]+\*\*)/g);
    return parts.map((part, i) => {
      const m = part.match(/^\[(\d+)\]$/);
      if (m) {
        const idx = Number(m[1]);
        const isCurrent = selectedMsgId === msg.id && activeEvidenceIdx === idx;
        return (
          <button
            key={`${msg.id}-c-${i}`}
            type="button"
            onClick={() => handleClickCitation(msg.id, idx)}
            className={`mx-0.5 inline-flex items-center rounded px-1.5 py-0.5 font-mono text-[10px] font-bold transition-colors ${
              isCurrent
                ? 'bg-blue-600 text-white'
                : 'bg-blue-50 text-blue-700 ring-1 ring-blue-200 hover:bg-blue-100'
            }`}
          >
            [{idx}]
          </button>
        );
      }
      if (part.startsWith('**') && part.endsWith('**')) {
        return (
          <strong key={`${msg.id}-b-${i}`} className="font-semibold text-slate-900">
            {part.slice(2, -2)}
          </strong>
        );
      }
      return <span key={`${msg.id}-t-${i}`}>{part}</span>;
    });
  };

  const tokenUsagePct = Math.min(92, 22 + turnsSinceSummary * 5);

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6">
      {toastMsg && (
        <div className="fixed right-5 bottom-5 z-50 flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Mobile Sticky 3-Tab Capsule Bar */}
      <div className="sticky top-[92px] z-30 -mx-4 mb-3 border-b border-slate-200/80 bg-[#F8FAFC]/95 px-4 py-2 backdrop-blur-sm lg:hidden">
        <div className="grid grid-cols-3 gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
          {(
            [
              { id: 'chat', label: '智能对话' },
              { id: 'docs', label: `知识库 (${docs.length})` },
              { id: 'trace', label: '溯源与记忆' },
            ] as const
          ).map((t) => {
            const active = mobileTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setMobileTab(t.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className={`min-h-[38px] rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Top Architecture Bar */}
      <section
        className={`rounded-xl border border-slate-200 bg-white p-4 shadow-xs ${
          mobileTab === 'docs' ? 'block' : 'hidden lg:block'
        }`}
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-md bg-blue-50 px-2.5 py-1 font-mono text-[11px] font-semibold text-blue-700">
              <GitBranch className="h-3.5 w-3.5" />
              <span>LangGraph StateGraph 双路统一编排</span>
            </span>
            <span className="font-mono text-[11px] text-slate-600">
              四层架构（共享 / 对话 / RAG / 编排）· 单轮端到端延迟 1.3–2.1s
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setDocModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
            >
              <FileUp className="h-3.5 w-3.5 text-emerald-600" />
              <span>+ 接入文档 (MD5 去重)</span>
            </button>

            <button
              type="button"
              onClick={handleSimulate12TurnSummary}
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
            >
              <BrainCircuit className="h-3.5 w-3.5" />
              <span>模拟触发 12 轮增量摘要</span>
            </button>

            <button
              type="button"
              onClick={handleResetChat}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>重置会话</span>
            </button>
          </div>
        </div>
      </section>

      {/* Main 3-Column Workbench */}
      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Knowledge Document Pool (MD5 Reuse + Explicit pdf_source) */}
        <aside
          className={`min-w-0 space-y-4 lg:col-span-3 ${
            mobileTab === 'docs' ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                <BookMarked className="h-4 w-4 text-blue-600" />
                <span>知识文档库（PDF / URL）</span>
              </div>
              <span className="font-mono text-[11px] text-slate-400">{docs.length} 份</span>
            </div>
            <p className="mt-1 text-[11px] text-slate-500">
              点击图钉可将该文档设为显式上下文 <code className="text-blue-700">pdf_source</code>（一级意图直达 RAG）。
            </p>

            <div className="mt-3 space-y-2.5">
              {docs.map((doc) => {
                const isPinned = pinnedDocId === doc.id;
                return (
                  <div
                    key={doc.id}
                    className={`rounded-lg border p-3 text-xs transition-colors ${
                      isPinned
                        ? 'border-blue-500 bg-blue-50/40 ring-1 ring-blue-500/20'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          {doc.sourceType === 'PDF' ? (
                            <FileText className="h-3.5 w-3.5 shrink-0 text-rose-600" />
                          ) : (
                            <Globe className="h-3.5 w-3.5 shrink-0 text-blue-600" />
                          )}
                          <span className="truncate font-semibold text-slate-900" title={doc.title}>
                            {doc.title}
                          </span>
                        </div>
                        <div className="mt-1 font-mono text-[10px] text-slate-500">
                          MD5: {doc.md5}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setPinnedDocId(isPinned ? null : doc.id)}
                        title={isPinned ? '取消绑定 pdf_source' : '设为显式 pdf_source'}
                        className={`shrink-0 rounded p-1 transition-colors ${
                          isPinned
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                        }`}
                      >
                        <Pin className="h-3 w-3" />
                      </button>
                    </div>

                    <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-1.5 text-[10px] text-slate-500">
                      <span>{doc.chunkCount} Chunks</span>
                      <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-mono font-medium text-emerald-700">
                        MD5 复用 {doc.reusedCount} 次
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </aside>

        {/* Center: Multi-Turn Chat Stream & Dual-Track Routing */}
        <section
          className={`min-w-0 flex-col rounded-xl border border-slate-200 bg-white shadow-xs lg:col-span-5 ${
            mobileTab === 'chat' ? 'flex' : 'hidden lg:flex'
          }`}
        >
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-blue-600" />
              <span className="text-sm font-bold text-slate-900">多轮对话与意图分流工作台</span>
            </div>
            {pinnedDoc ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-medium text-blue-700 ring-1 ring-blue-200">
                <Pin className="h-3 w-3" />
                <span className="max-w-[140px] truncate">已锁定：{pinnedDoc.title}</span>
              </span>
            ) : (
              <span className="text-[11px] text-slate-500">三级意图自动路由</span>
            )}
          </div>

          {/* Chat Thread */}
          <div className="max-h-[520px] flex-1 space-y-4 overflow-y-auto p-4">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              const isSelected = selectedMsgId === msg.id;

              return (
                <div
                  key={msg.id}
                  className={`flex gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  {!isUser && (
                    <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white">
                      <Bot className="h-4 w-4" />
                    </span>
                  )}

                  <div
                    onClick={() => {
                      if (!isUser) {
                        setSelectedMsgId(msg.id);
                        setActiveEvidenceIdx(msg.evidences?.[0]?.index ?? null);
                      }
                    }}
                    className={`max-w-[88%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                      isUser
                        ? 'bg-slate-900 text-white'
                        : `cursor-pointer border transition-all ${
                            isSelected
                              ? 'border-blue-400 bg-blue-50/35 ring-1 ring-blue-200'
                              : 'border-slate-200 bg-slate-50/70 hover:border-slate-300'
                          }`
                    }`}
                  >
                    {!isUser && msg.route && (
                      <div className="mb-1.5 flex flex-wrap items-center gap-1.5 border-b border-slate-200/80 pb-1.5 text-[10px]">
                        <span
                          className={`rounded-full px-2 py-0.5 font-semibold ${
                            msg.route === 'RAG 文档流'
                              ? 'bg-blue-100 text-blue-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {msg.route}
                        </span>
                        <span className="rounded bg-white px-1.5 py-0.5 font-medium text-slate-600 ring-1 ring-slate-200">
                          {msg.intentTier}
                        </span>
                        <span className="ml-auto font-mono text-slate-400 tabular-nums">
                          {msg.latencySec?.toFixed(2)}s
                        </span>
                      </div>
                    )}

                    <div className={isUser ? 'text-white' : 'text-slate-800'}>
                      {isUser ? msg.content : renderRichContent(msg)}
                    </div>
                  </div>

                  {isUser && (
                    <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-200 text-slate-700">
                      <User className="h-4 w-4" />
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Quick Prompts + Input */}
          <div className="border-t border-slate-200 bg-slate-50/70 p-3.5">
            <div className="mb-2.5 flex flex-wrap gap-1.5">
              {KORA_QUICK_PROMPTS.map((qp) => (
                <button
                  key={qp.id}
                  type="button"
                  onClick={() => sendMessage(qp.prompt)}
                  className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                >
                  <Sparkles className="h-3 w-3 text-blue-600" />
                  <span>{qp.label}</span>
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage(inputValue);
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder="输入客服或售后政策问题（如：退货运费谁出 / 修改订单地址）..."
                className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-blue-500"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <Send className="h-3.5 w-3.5" />
                <span>发送</span>
              </button>
            </form>
          </div>
        </section>

        {/* Right: Evidence Rerank Cards & 3-Tier Memory Monitor */}
        <aside
          className={`min-w-0 lg:col-span-4 ${
            mobileTab === 'trace' ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="rounded-xl border border-slate-200 bg-white shadow-xs lg:sticky lg:top-[72px]">
            <div className="flex items-center justify-between border-b border-slate-100 px-3 py-2 lg:hidden">
              <button
                type="button"
                onClick={() => {
                  setMobileTab('chat');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>返回对话</span>
              </button>
              <span className="font-mono text-[11px] text-slate-500">溯源与记忆详情</span>
            </div>
            <div className="flex border-b border-slate-200 px-3 pt-2">
              <button
                type="button"
                onClick={() => setRightTab('evidence')}
                className={`flex items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-semibold transition-colors ${
                  rightTab === 'evidence'
                    ? 'border-blue-600 text-blue-700'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
                <span>Evidence 溯源</span>
              </button>
              <button
                type="button"
                onClick={() => setRightTab('memory')}
                className={`flex items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-semibold transition-colors ${
                  rightTab === 'memory'
                    ? 'border-blue-600 text-blue-700'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <BrainCircuit className="h-3.5 w-3.5" />
                <span>三级记忆监控</span>
              </button>
            </div>

            {rightTab === 'evidence' ? (
              <div className="space-y-3 p-4 text-xs">
                {selectedAssistantMsg?.rewrittenQuery && (
                  <div className="rounded-lg border border-blue-100 bg-blue-50/50 p-3">
                    <div className="text-[11px] font-semibold text-blue-900">
                      查询改写（指代消解独立检索式）
                    </div>
                    <p className="mt-1 text-[11px] text-slate-700">
                      {selectedAssistantMsg.rewrittenQuery}
                    </p>
                  </div>
                )}

                {selectedAssistantMsg?.evidences && selectedAssistantMsg.evidences.length > 0 ? (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>Milvus 召回 Top-10 → LLM 批量精排 Top-4</span>
                      <span className="font-mono">可溯源片段</span>
                    </div>

                    {selectedAssistantMsg.evidences.map((ev: KoraEvidence) => {
                      const active = activeEvidenceIdx === ev.index;
                      return (
                        <div
                          key={ev.index}
                          onClick={() => setActiveEvidenceIdx(ev.index)}
                          className={`cursor-pointer rounded-lg border p-3 transition-all ${
                            active
                              ? 'border-blue-500 bg-blue-50/50 ring-1 ring-blue-200'
                              : 'border-slate-200 bg-white hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
                              <span className="rounded bg-blue-600 px-1.5 py-0.5 font-mono text-[10px] text-white">
                                [{ev.index}]
                              </span>
                              <span className="truncate">{ev.docTitle}</span>
                            </span>
                            <span className="shrink-0 font-mono text-[10px] text-slate-500">
                              P{ev.page}
                            </span>
                          </div>

                          <p className="mt-2 leading-relaxed text-slate-700">{ev.quote}</p>

                          <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-1.5 font-mono text-[10px] text-slate-500 tabular-nums">
                            <span>初排向量分：{ev.vectorScore.toFixed(2)}</span>
                            <span className="font-semibold text-emerald-700">
                              LLM 精排分：{ev.rerankScore.toFixed(2)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-5 text-center text-slate-500">
                    当前选中的回复属于「规则客服流」（订单/地址/转人工），未触发 RAG 知识文档检索。点击带有蓝色 [1][2] 角标的回复可查看溯源。
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-4 p-4 text-xs">
                {/* Tier 1: Key Facts */}
                <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3">
                  <div className="font-semibold text-slate-900">
                    1. 关键因素层（核心业务实体持久化）
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {Object.entries(facts).map(([k, v]) => (
                      <span
                        key={k}
                        className="rounded-md border border-blue-200 bg-white px-2 py-1 text-[11px]"
                      >
                        <strong className="text-blue-700">{k}：</strong>
                        <span className="text-slate-800">{v}</span>
                      </span>
                    ))}
                  </div>
                </div>

                {/* Tier 2: Incremental Summary */}
                <div className="rounded-lg border border-slate-200 bg-white p-3">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900">
                      2. 增量摘要层（每 12 条触发合并）
                    </span>
                    <span className="font-mono text-[11px] font-semibold text-blue-700 tabular-nums">
                      {turnsSinceSummary} / 12 消息
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-blue-600 transition-all"
                      style={{ width: `${Math.round((turnsSinceSummary / 12) * 100)}%` }}
                    />
                  </div>
                  <p className="mt-2.5 rounded bg-slate-50 p-2.5 text-[11px] leading-relaxed text-slate-700">
                    {incrementalSummary}
                  </p>
                </div>

                {/* Tier 3: Recent Window Budget */}
                <div className="rounded-lg border border-slate-200 bg-white p-3">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900">
                      3. 近期消息窗口（防上下文溢出控制）
                    </span>
                    <span className="font-mono text-[11px] text-emerald-700 tabular-nums">
                      Token 占用 {tokenUsagePct}%
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all"
                      style={{ width: `${tokenUsagePct}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-[11px] text-slate-500">
                    组装顺序：核心事实 → 增量摘要（v{summaryVersion}）→ 近期消息窗口，严格控制上下文长度。
                  </p>
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Document Ingest & MD5 Dedup Modal */}
      {docModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <Link2 className="h-4 w-4 text-blue-600" />
                <h3 className="text-sm font-bold text-slate-900">接入知识文档（MD5 指纹去重）</h3>
              </div>
              <button
                type="button"
                onClick={() => setDocModalOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 p-5 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-slate-700">来源类型</label>
                <div className="flex gap-2">
                  {(['PDF', 'URL'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setNewDocType(t)}
                      className={`flex-1 rounded-md border py-1.5 font-semibold ${
                        newDocType === t
                          ? 'border-blue-600 bg-blue-50 text-blue-700'
                          : 'border-slate-200 text-slate-600'
                      }`}
                    >
                      {t} 文档
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-slate-700">文档名或 URL</label>
                <input
                  type="text"
                  value={newDocTitle}
                  onChange={(e) => setNewDocTitle(e.target.value)}
                  className="w-full rounded-md border border-slate-200 px-3 py-1.5 text-xs text-slate-900 outline-none focus:border-blue-500"
                />
              </div>

              <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3 text-[11px] text-emerald-900">
                <div className="font-semibold">验证 MD5 二次提问免重建</div>
                <p className="mt-0.5 text-emerald-800">
                  对相同文件计算 MD5，若已存在则跳过切块与 Embedding，0ms 直接复用 Milvus 索引。
                </p>
                <button
                  type="button"
                  onClick={() => handleIngestDoc(true)}
                  className="mt-2 inline-flex items-center gap-1.5 rounded bg-emerald-600 px-3 py-1 font-semibold text-white hover:bg-emerald-700"
                >
                  <CopyCheck className="h-3.5 w-3.5" />
                  <span>模拟重复上传验证 MD5 复用</span>
                </button>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
              <button
                type="button"
                onClick={() => setDocModalOpen(false)}
                className="rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => handleIngestDoc(false)}
                className="rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
              >
                解析并建立索引
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
