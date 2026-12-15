import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookMarked,
  Bot,
  BrainCircuit,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CopyCheck,
  FileText,
  FileUp,
  Globe,
  Link2,
  MessageSquare,
  Pin,
  RotateCcw,
  Send,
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
import {
  ArchDrawerTrigger,
  ArchSpecDrawer,
  MobileTabCapsule,
} from '../components/EnterpriseUi';
import { useOverlay } from '../hooks/useOverlay';

export const KoraChatWorkbench: React.FC = () => {
  const [mobileTab, setMobileTab] = useState<'chat' | 'docs' | 'trace'>('chat');
  const [docs, setDocs] = useState<KnowledgeDoc[]>(INITIAL_KORA_DOCS);
  const [pinnedDocId, setPinnedDocId] = useState<string | null>(null);
  const [messages, setMessages] = useState<KoraMessage[]>(INITIAL_KORA_MESSAGES);
  const [inputValue, setInputValue] = useState('');

  // Auto-scroll chat container ref & mount tracker
  const chatContainerRef = useRef<HTMLDivElement | null>(null);
  const isFirstRenderRef = useRef<boolean>(true);
  const scrollFrameRef = useRef<number | null>(null);
  const messageIdRef = useRef(0);

  // Right panel state & collapsible sections
  const [rightTab, setRightTab] = useState<'evidence' | 'memory'>('evidence');
  const [selectedMsgId, setSelectedMsgId] = useState<string>('msg-init-4');
  const [activeEvidenceIdx, setActiveEvidenceIdx] = useState<number | null>(1);
  const [showRewriteDetail, setShowRewriteDetail] = useState<boolean>(false);
  const [showContextBudget, setShowContextBudget] = useState<boolean>(false);

  // Session memory state
  const [facts, setFacts] = useState<Record<string, string>>({
    订单号: 'ORD-20261214-8821',
    收货地址: '北京市海淀区中关村大街1号',
    关注品类: '生鲜冷链水果',
  });
  const [turnsSinceSummary, setTurnsSinceSummary] = useState<number>(4);
  const [incrementalSummary, setIncrementalSummary] = useState<string>(
    '客户已查询订单 ORD-20261214-8821 干线物流状态，重点咨询生鲜水果签收破损赔付规则，暂未发起退单。',
  );
  const [summaryVersion, setSummaryVersion] = useState<number>(1);

  // Modals & Drawers
  const [docModalOpen, setDocModalOpen] = useState(false);
  const [archDrawerOpen, setArchDrawerOpen] = useState(false);
  const [newDocTitle, setNewDocTitle] = useState('2026_跨境保税退税规范.pdf');
  const [newDocType, setNewDocType] = useState<'PDF' | 'URL'>('PDF');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useOverlay(docModalOpen, () => setDocModalOpen(false));

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((curr) => (curr === msg ? null : curr)), 3200);
  };

  // Fix: Automatically scroll chat thread container to bottom when new messages arrive
  useEffect(() => {
    const el = chatContainerRef.current;
    if (!el) return;
    const smooth = !isFirstRenderRef.current;
    isFirstRenderRef.current = false;
    if (scrollFrameRef.current !== null) cancelAnimationFrame(scrollFrameRef.current);
    scrollFrameRef.current = requestAnimationFrame(() => {
      el.scrollTo({
        top: el.scrollHeight,
        behavior: smooth ? 'smooth' : 'auto',
      });
      scrollFrameRef.current = null;
    });
    return () => {
      if (scrollFrameRef.current !== null) cancelAnimationFrame(scrollFrameRef.current);
      scrollFrameRef.current = null;
    };
  }, [messages.length]);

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
    const messageSequence = ++messageIdRef.current;
    const userMsg: KoraMessage = {
      id: `u-${Date.now()}-${messageSequence}`,
      role: 'user',
      content: trimmed,
      timestamp: now,
    };

    const replyData = simulateKoraReply(trimmed, pinnedDoc);
    const assistantId = `a-${Date.now()}-${messageSequence}`;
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

    setTurnsSinceSummary((prev) => {
      const next = prev + 2;
      if (next >= 12) {
        setSummaryVersion((v) => v + 1);
        setIncrementalSummary(
          (old) =>
            `${old} 近期新增诉求围绕「${trimmed.slice(0, 18)}」，已同步锁定订单与收货信息。`,
        );
        showToast('会话已满 12 条消息：自动归档历史摘要，保持上下文响应流畅');
        return 2;
      }
      return next;
    });

    setInputValue('');
  };

  const handleArchiveSummary = () => {
    setSummaryVersion((v) => v + 1);
    setTurnsSinceSummary(2);
    setIncrementalSummary(
      `[摘要归档 v${summaryVersion + 1}] 已合并近期多轮对话，关键客户信息（订单号：${
        facts['订单号'] ?? '无'
      }，收货地址：${facts['收货地址'] ?? '无'}）已持久化保留。`,
    );
    setRightTab('memory');
    showToast('已生成当前会话摘要并压缩历史上下文');
  };

  const handleIngestDoc = (verifyExisting: boolean) => {
    if (verifyExisting) {
      const target = docs[0];
      setDocs((prev) =>
        prev.map((d) => (d.id === target.id ? { ...d, reusedCount: d.reusedCount + 1 } : d)),
      );
      setDocModalOpen(false);
      showToast(`文档指纹命中（${target.md5}）：《${target.title}》直接复用既有知识索引`);
      return;
    }

    const title = newDocTitle.trim() || '未命名知识文档.pdf';
    const dup = docs.find((d) => d.title === title);
    if (dup) {
      setDocs((prev) =>
        prev.map((d) => (d.id === dup.id ? { ...d, reusedCount: d.reusedCount + 1 } : d)),
      );
      setDocModalOpen(false);
      showToast(`检测到一致文档指纹（${dup.md5}），已直接关联既有索引`);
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
      indexedAt: '刚刚同步',
    };
    setDocs((prev) => [created, ...prev]);
    setPinnedDocId(created.id);
    setDocModalOpen(false);
    showToast(`已完成《${title}》文档解析与知识库上架`);
  };

  const handleNewSession = () => {
    setMessages(INITIAL_KORA_MESSAGES);
    setSelectedMsgId('msg-init-4');
    setActiveEvidenceIdx(1);
    setTurnsSinceSummary(4);
    setPinnedDocId(null);
    showToast('已开启新客服会话');
  };

  const handleClickCitation = (msgId: string, idx: number) => {
    setSelectedMsgId(msgId);
    setActiveEvidenceIdx(idx);
    setRightTab('evidence');
    setMobileTab('trace');
  };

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
            onClick={(e) => {
              e.stopPropagation();
              handleClickCitation(msg.id, idx);
            }}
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
    <div className="mx-auto max-w-[1440px] px-4 pt-5 pb-10 sm:px-6">
      {toastMsg && (
        <div className="fixed right-4 bottom-4 left-4 z-50 flex items-center gap-2 rounded-2xl bg-slate-900 px-4 py-3 text-xs font-medium text-white shadow-xl sm:right-6 sm:bottom-6 sm:left-auto">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Mobile Sticky 3-Tab Capsule Bar */}
      <MobileTabCapsule
        tabs={[
          { id: 'chat', label: '智能对话' },
          { id: 'docs', label: `知识库 (${docs.length})` },
          { id: 'trace', label: '溯源与状态' },
        ]}
        activeTab={mobileTab}
        onSelect={setMobileTab}
      />

      {/* Clean Enterprise Service Header */}
      <section className="surface-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700">
                <MessageSquare className="h-3.5 w-3.5" />
                <span>Kora 智能客服坐席台</span>
              </span>
              <h1 className="text-base font-semibold tracking-tight text-slate-900 sm:text-lg">
                订单服务与知识文档协同应答
              </h1>
            </div>
            <p className="mt-1.5 text-xs text-slate-500">
              当前工单关联：
              <strong className="font-mono text-slate-800">{facts['订单号']}</strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setDocModalOpen(true)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100"
            >
              <FileUp className="h-3.5 w-3.5 text-emerald-600" />
              <span>+ 导入知识文档</span>
            </button>

            <button
              type="button"
              onClick={handleArchiveSummary}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-xs font-medium text-slate-700 shadow-[inset_0_0_0_1px_#e6ebf2] transition-colors hover:bg-slate-50"
            >
              <BrainCircuit className="h-3.5 w-3.5 text-blue-600" />
              <span>生成会话摘要</span>
            </button>

            <button
              type="button"
              onClick={handleNewSession}
              className="inline-flex min-h-[40px] items-center gap-1 rounded-full bg-white px-3.5 py-2 text-xs font-medium text-slate-600 shadow-[inset_0_0_0_1px_#e6ebf2] transition-colors hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>新建会话</span>
            </button>

            <ArchDrawerTrigger onClick={() => setArchDrawerOpen(true)} />
          </div>
        </div>
      </section>

      {/* Main 3-Column Enterprise Workbench (Single-Page Scrollable Chat + Tabbed Side Panels) */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Knowledge Document Pool */}
        <aside
          className={`min-w-0 space-y-4 lg:col-span-3 ${
            mobileTab === 'docs' ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="surface-card p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                <BookMarked className="h-4 w-4 text-blue-600" />
                <span>生效知识文档库</span>
              </div>
              <span className="font-mono text-[11px] text-slate-400">{docs.length} 份</span>
            </div>
            <p className="mt-1 text-[11px] text-slate-500">
              点击图钉可锁定当前会话优先参考的业务规范文档。
            </p>

            <div className="mt-3 space-y-2.5">
              {docs.map((doc) => {
                const isPinned = pinnedDocId === doc.id;
                return (
                  <div
                    key={doc.id}
                    className={`rounded-xl p-3.5 text-xs transition-colors ${
                      isPinned
                        ? 'bg-blue-50/60 ring-1 ring-blue-400/60'
                        : 'bg-slate-50/60 hover:bg-slate-100/70'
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
                        <div className="mt-1 text-[10px] text-slate-400">
                          更新于 {doc.indexedAt} · {doc.chunkCount} 条款片段
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setPinnedDocId(isPinned ? null : doc.id)}
                        title={isPinned ? '取消指定文档' : '指定为当前参考文档'}
                        className={`shrink-0 rounded p-1.5 transition-colors ${
                          isPinned
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                        }`}
                      >
                        <Pin className="h-3 w-3" />
                      </button>
                    </div>

                    {doc.reusedCount > 0 && (
                      <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-1.5 text-[10px] text-slate-500">
                        <span className="font-mono text-slate-400">指纹 {doc.md5.slice(0, 8)}</span>
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-medium text-slate-600">
                          索引命中 {doc.reusedCount} 次
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </aside>

        {/* Center: Primary Single-Page Auto-Scrolling Chat Stream */}
        <section
          className={`min-w-0 flex-col surface-card overflow-hidden lg:col-span-5 ${
            mobileTab === 'chat' ? 'flex' : 'hidden lg:flex'
          }`}
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-200/70 px-4 py-3.5">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              <span className="text-sm font-bold text-slate-900">客户服务对话窗口</span>
            </div>
            {pinnedDoc ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-medium text-blue-700 ring-1 ring-blue-200">
                <Pin className="h-3 w-3" />
                <span className="max-w-[150px] truncate">限定文档：{pinnedDoc.title}</span>
              </span>
            ) : (
              <span className="text-[11px] text-slate-400">订单服务与知识库协同响应</span>
            )}
          </div>

          {/* Chat Thread with Ref Auto-Scroll */}
          <div
            ref={chatContainerRef}
            className="h-[460px] space-y-4 overflow-y-auto px-4 py-5 sm:h-[520px]"
          >
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              const isSelected = selectedMsgId === msg.id;

              return (
                <div
                  key={msg.id}
                  className={`flex gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  {!isUser && (
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white">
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
                    className={`max-w-[88%] rounded-2xl px-4 py-3 text-[13px] leading-relaxed ${
                      isUser
                        ? 'bg-slate-900 text-white'
                        : `cursor-pointer transition-all ${
                            isSelected
                              ? 'bg-blue-50/70 ring-1 ring-blue-300'
                              : 'bg-slate-50/70 hover:bg-slate-100/70'
                          }`
                    }`}
                  >
                    {/* Primary Visual Focus: Message Content First */}
                    <div className={isUser ? 'text-white' : 'text-slate-800'}>
                      {isUser ? msg.content : renderRichContent(msg)}
                    </div>

                    {/* Subdued Secondary Footer Metadata */}
                    {!isUser && msg.route && (
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-1.5 text-[10px] text-slate-400">
                        <div className="flex items-center gap-1.5 whitespace-nowrap">
                          <span
                            className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                              msg.route === 'RAG 文档流' ? 'bg-blue-500' : 'bg-emerald-500'
                            }`}
                          />
                          <span>{msg.route === 'RAG 文档流' ? '知识条款答复' : '订单服务受理'}</span>
                          <span>·</span>
                          <span className="font-mono">{msg.timestamp}</span>
                        </div>
                        {msg.evidences && msg.evidences.length > 0 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleClickCitation(msg.id, msg.evidences?.[0]?.index ?? 1);
                            }}
                            className="shrink-0 whitespace-nowrap font-medium text-blue-600 hover:underline"
                          >
                            引用条款 ({msg.evidences.length})
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {isUser && (
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-200 text-slate-700">
                      <User className="h-4 w-4" />
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Quick Service Prompts + Input */}
          <div className="border-t border-slate-200/70 bg-slate-50/60 p-3.5 sm:p-4">
            <div className="mb-3 flex flex-wrap gap-1.5">
              {KORA_QUICK_PROMPTS.map((qp) => (
                <button
                  key={qp.id}
                  type="button"
                  onClick={() => sendMessage(qp.prompt)}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-full bg-white px-3 py-1 text-[11px] font-medium text-slate-700 shadow-[inset_0_0_0_1px_#e6ebf2] transition-colors hover:bg-blue-50 hover:text-blue-700"
                >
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
                placeholder="输入客户咨询内容（如：退货运费谁承担 / 修改订单收货地址）..."
                className="field-input min-w-0 flex-1 px-3.5 py-2.5 text-sm"
              />
              <button type="submit" className="btn-primary shrink-0 text-xs">
                <Send className="h-3.5 w-3.5" />
                <span>发送</span>
              </button>
            </form>
          </div>
        </section>

        {/* Right: Tabbed & Collapsible Citation Evidence + Customer Session State */}
        <aside
          className={`min-w-0 lg:col-span-4 ${
            mobileTab === 'trace' ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="surface-card overflow-hidden lg:sticky lg:top-[calc(var(--nav-h,108px)+16px)]">
            <div className="flex items-center justify-between border-b border-slate-100 px-3 py-2.5 lg:hidden">
              <button
                type="button"
                onClick={() => {
                  setMobileTab('chat');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-slate-100 px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-200/70"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>返回对话</span>
              </button>
              <span className="text-[11px] text-slate-500">引用依据与会话信息</span>
            </div>

            <div className="flex gap-1 p-2">
              <button
                type="button"
                onClick={() => setRightTab('evidence')}
                className={`flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
                  rightTab === 'evidence'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-500 hover:bg-slate-100/80 hover:text-slate-800'
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
                <span>引用条款溯源</span>
              </button>
              <button
                type="button"
                onClick={() => setRightTab('memory')}
                className={`flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
                  rightTab === 'memory'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-500 hover:bg-slate-100/80 hover:text-slate-800'
                }`}
              >
                <BrainCircuit className="h-3.5 w-3.5" />
                <span>客户画像与摘要</span>
              </button>
            </div>

            {rightTab === 'evidence' ? (
              <div className="space-y-3 p-4 text-xs">
                {selectedAssistantMsg?.evidences && selectedAssistantMsg.evidences.length > 0 ? (
                  <>
                    <div className="space-y-2.5">
                      {selectedAssistantMsg.evidences.map((ev: KoraEvidence) => {
                        const active = activeEvidenceIdx === ev.index;
                        return (
                          <div
                            key={ev.index}
                            onClick={() => setActiveEvidenceIdx(ev.index)}
                            className={`cursor-pointer rounded-xl p-3.5 transition-all ${
                              active
                                ? 'bg-blue-50/60 ring-1 ring-blue-300'
                                : 'bg-slate-50/60 hover:bg-slate-100/70'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex min-w-0 items-center gap-1.5 font-semibold text-slate-900">
                                <span className="rounded bg-blue-600 px-1.5 py-0.5 font-mono text-[10px] text-white">
                                  [{ev.index}]
                                </span>
                                <span className="truncate">{ev.docTitle}</span>
                              </span>
                              <span className="shrink-0 font-mono text-[10px] text-slate-500">
                                第 {ev.page} 页
                              </span>
                            </div>

                            <p className="mt-2 leading-relaxed text-slate-700">{ev.quote}</p>

                            <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-1.5 font-mono text-[10px] text-slate-400 tabular-nums">
                              <span>相关性评分</span>
                              <span className="font-semibold text-emerald-700">
                                {(ev.rerankScore * 100).toFixed(0)}% 匹配
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Collapsible Secondary Retrieval Detail */}
                    {selectedAssistantMsg.rewrittenQuery && (
                      <div className="surface-panel">
                        <button
                          type="button"
                          onClick={() => setShowRewriteDetail((v) => !v)}
                          className="flex w-full items-center justify-between px-3 py-2 text-left text-[11px] font-medium text-slate-600 hover:text-slate-900"
                        >
                          <span>查看检索词改写详情</span>
                          {showRewriteDetail ? (
                            <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                          )}
                        </button>
                        {showRewriteDetail && (
                          <div className="border-t border-slate-200/80 px-3 py-2 text-[11px] text-slate-600">
                            {selectedAssistantMsg.rewrittenQuery}
                          </div>
                        )}
                      </div>
                    )}
                  </>
                ) : (
                  <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-5 text-center text-slate-500">
                    当前回复为订单业务办理（查物流/改地址/转人工），未引用文档条款。点击带 [1][2] 角标的回复可核对政策原文。
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3.5 p-4 text-xs">
                {/* Primary: Customer Entities */}
                <div className="surface-panel p-3.5">
                  <div className="font-semibold text-slate-900">当前会话识别要素</div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {Object.entries(facts).map(([k, v]) => (
                      <span
                        key={k}
                        className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px]"
                      >
                        <strong className="text-slate-500">{k}：</strong>
                        <span className="font-medium text-slate-900">{v}</span>
                      </span>
                    ))}
                  </div>
                </div>

                {/* Secondary: Conversation Summary */}
                <div className="rounded-xl bg-white p-3.5 ring-1 ring-slate-200/70">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900">会话诉求摘要</span>
                    <span className="font-mono text-[10px] text-slate-400">v{summaryVersion}</span>
                  </div>
                  <p className="mt-2 rounded bg-slate-50 p-2.5 text-[11px] leading-relaxed text-slate-700">
                    {incrementalSummary}
                  </p>
                </div>

                {/* Collapsible Tertiary Technical State */}
                <div className="surface-panel">
                  <button
                    type="button"
                    onClick={() => setShowContextBudget((v) => !v)}
                    className="flex w-full items-center justify-between px-3 py-2 text-left text-[11px] font-medium text-slate-600 hover:text-slate-900"
                  >
                    <span>上下文窗口容量监控（{tokenUsagePct}%）</span>
                    {showContextBudget ? (
                      <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                    )}
                  </button>
                  {showContextBudget && (
                    <div className="space-y-2 border-t border-slate-200/80 px-3 py-2.5 text-[11px] text-slate-600">
                      <div className="flex items-center justify-between">
                        <span>距下次自动归档</span>
                        <span className="font-mono font-semibold text-blue-700">
                          {turnsSinceSummary} / 12 条消息
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                        <div
                          className="h-full rounded-full bg-blue-600 transition-all"
                          style={{ width: `${tokenUsagePct}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* System Architecture & Benchmark Drawer */}
      <ArchSpecDrawer
        open={archDrawerOpen}
        onClose={() => setArchDrawerOpen(false)}
        title="Kora 智能客服平台 · 架构与性能指标"
        subtitle="LangGraph StateGraph 双路编排 + 三级记忆防溢出架构"
        metrics={[
          { value: '1.3–2.1s', label: '单轮端到端响应延迟', note: '含改写、召回、精排与上下文组装' },
          { value: 'Top-10→4', label: '双阶段检索精排漏斗', note: 'Milvus 向量初排 + LLM 批量打分精排' },
          { value: '12 条/次', label: '增量摘要触发阈值', note: '上下文 Token 占用平均降低约 62%' },
          { value: '0ms 复用', label: '文档 MD5 指纹去重', note: '重复文档免切块与免重建向量索引' },
        ]}
        sections={[
          {
            title: '四层架构与三级意图分流',
            badge: 'LangGraph StateGraph',
            items: [
              '按共享层 / 对话层 / RAG 层 / 编排层解耦，conditional_edges 统一调度规则客服流与知识文档流',
              '三级意图识别：显式绑定文档（pdf_source）→ 高确定性订单/投诉规则命中 → LLM 语义路由，支持单节点降级',
            ],
          },
          {
            title: '三级记忆管理与可溯源 Evidence',
            badge: 'Memory + RAG',
            items: [
              '按「核心事实层 → 增量摘要层 → 近期消息窗口」顺序组装 Prompt，长会话不丢失订单号与地址',
              '所有政策答复附带原文摘录、页码与双阶段匹配得分，降低客服退赔承诺幻觉',
            ],
          },
        ]}
      />

      {/* Document Import & Fingerprint Deduplication Modal */}
      {docModalOpen && (
        <div
          onClick={() => setDocModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="导入业务知识文档"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
              <div className="flex min-w-0 items-center gap-2">
                <Link2 className="h-4 w-4 shrink-0 text-blue-600" />
                <h3 className="text-sm font-bold text-slate-900">导入业务知识文档</h3>
              </div>
              <button
                type="button"
                onClick={() => setDocModalOpen(false)}
                aria-label="关闭导入窗口"
                className="shrink-0 rounded p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 p-5 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-slate-700">文档载体</label>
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
                <label htmlFor="kora-doc-title" className="mb-1 block font-semibold text-slate-700">
                  文档名称或链接
                </label>
                <input
                  id="kora-doc-title"
                  type="text"
                  value={newDocTitle}
                  onChange={(e) => setNewDocTitle(e.target.value)}
                  className="w-full rounded-md border border-slate-200 px-3 py-1.5 text-xs text-slate-900 outline-none focus:border-blue-500"
                />
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-[11px] text-slate-700">
                <div className="font-semibold text-slate-900">内容指纹去重机制</div>
                <p className="mt-0.5 text-slate-500">
                  导入时自动校验文件指纹，若与在库规范一致则直接关联已有向量索引，避免重复切块入库。
                </p>
                <button
                  type="button"
                  onClick={() => handleIngestDoc(true)}
                  className="mt-2 inline-flex items-center gap-1.5 rounded border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <CopyCheck className="h-3.5 w-3.5 text-emerald-600" />
                  <span>校验已有文档指纹</span>
                </button>
              </div>
            </div>

            <div className="flex flex-col-reverse gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3 sm:flex-row sm:items-center sm:justify-end">
              <button
                type="button"
                onClick={() => setDocModalOpen(false)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 sm:w-auto"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => handleIngestDoc(false)}
                className="w-full rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white transition-all hover:bg-blue-700 active:scale-[0.98] sm:w-auto"
              >
                解析并上架
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
