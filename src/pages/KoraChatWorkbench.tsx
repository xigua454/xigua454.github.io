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
  CreditCard,
  FileSearch,
  FileText,
  FileUp,
  Globe,
  Headset,
  Layers,
  Link2,
  MessageSquare,
  PackageSearch,
  Pin,
  RotateCcw,
  ScrollText,
  Send,
  User,
  X,
  type LucideIcon,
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
import { ArchSpecDrawer, MobileTabCapsule } from '../components/EnterpriseUi';
import { useOverlay } from '../hooks/useOverlay';

const QUICK_PROMPT_ICONS: Record<string, LucideIcon> = {
  'qp-order': PackageSearch,
  'qp-fresh-rag': ScrollText,
  'qp-invoice': CreditCard,
  'qp-human': Headset,
};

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
            className={`mx-0.5 inline-flex items-center rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold transition-colors ${
              isCurrent
                ? 'bg-[var(--accent)] text-white'
                : 'bg-[var(--accent-tint)] text-[var(--accent)] hover:opacity-80'
            }`}
          >
            [{idx}]
          </button>
        );
      }
      if (part.startsWith('**') && part.endsWith('**')) {
        return (
          <strong key={`${msg.id}-b-${i}`} className="font-semibold text-[#1F2329]">
            {part.slice(2, -2)}
          </strong>
        );
      }
      return <span key={`${msg.id}-t-${i}`}>{part}</span>;
    });
  };

  const tokenUsagePct = Math.min(92, 22 + turnsSinceSummary * 5);

  return (
    <div className="mx-auto max-w-[1440px] px-4 pt-2 pb-3 sm:px-6">
      {toastMsg && (
        <div className="fixed top-16 right-4 left-4 z-50 flex items-center gap-2 rounded-md border border-[#E5E6EB] bg-white px-4 py-3 text-xs font-medium text-[#1F2329] sm:right-6 sm:left-auto">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--accent)]" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Mobile Sticky 3-Tab Capsule Bar */}
      <MobileTabCapsule
        tabs={[
          { id: 'chat', label: '智能对话', icon: MessageSquare },
          { id: 'docs', label: `知识库 (${docs.length})`, icon: BookMarked },
          { id: 'trace', label: '溯源与状态', icon: FileSearch },
        ]}
        activeTab={mobileTab}
        onSelect={setMobileTab}
      />

      {/* Seamless Full-Screen IM Window: 1px hairlines, single scroll owner per column */}
      <div className="overflow-hidden rounded-lg border border-[#E5E6EB] bg-white lg:mt-1 lg:grid lg:h-[calc(100dvh-var(--nav-h)-24px)] lg:min-h-[600px] lg:grid-cols-12">
        {/* Left: Knowledge Document Pool */}
        <aside
          className={`min-w-0 lg:col-span-3 lg:h-full lg:overflow-y-auto lg:border-r lg:border-[#E5E6EB] ${
            mobileTab === 'docs' ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="flex items-center justify-between gap-2 border-b border-[#E5E6EB] px-3.5 py-2.5">
            <div className="flex min-w-0 items-center gap-2">
              <span className="icon-badge icon-badge-sm">
                <BookMarked className="h-3.5 w-3.5" />
              </span>
              <span className="truncate text-[13px] font-semibold text-[#1F2329]">
                生效知识文档库
              </span>
            </div>
            <span className="shrink-0 font-mono text-[11px] text-[#8F959E]">{docs.length} 份</span>
          </div>

          <p className="px-3.5 pt-3 text-[11px] leading-relaxed text-[#8F959E]">
            点击图钉可锁定当前会话优先参考的业务规范文档。
          </p>

          <div className="space-y-2 p-3">
            {docs.map((doc) => {
              const isPinned = pinnedDocId === doc.id;
              return (
                <div
                  key={doc.id}
                  className={`rounded-md border p-3 text-xs transition-colors ${
                    isPinned
                      ? 'border-[var(--accent-line)] bg-[var(--accent-tint)]'
                      : 'border-[#E5E6EB] bg-white hover:bg-[#F7F8FA]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        {doc.sourceType === 'PDF' ? (
                          <FileText className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                        ) : (
                          <Globe className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                        )}
                        <span
                          className="truncate font-semibold text-[#1F2329]"
                          title={doc.title}
                        >
                          {doc.title}
                        </span>
                      </div>
                      <div className="mt-1 text-[10px] text-[#8F959E]">
                        更新于 {doc.indexedAt} · {doc.chunkCount} 条款片段
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setPinnedDocId(isPinned ? null : doc.id)}
                      title={isPinned ? '取消指定文档' : '指定为当前参考文档'}
                      className={`shrink-0 rounded p-1.5 transition-colors ${
                        isPinned
                          ? 'bg-[var(--accent)] text-white'
                          : 'bg-[#F5F6F8] text-[#8F959E] hover:text-[#1F2329]'
                      }`}
                    >
                      <Pin className="h-3 w-3" />
                    </button>
                  </div>

                  {doc.reusedCount > 0 && (
                    <div className="mt-2 flex items-center justify-between border-t border-[#E5E6EB] pt-1.5 text-[10px] text-[#646A73]">
                      <span className="font-mono text-[#8F959E]">指纹 {doc.md5.slice(0, 8)}</span>
                      <span className="rounded bg-[#F5F6F8] px-1.5 py-0.5 font-medium text-[#4E5358]">
                        索引命中 {doc.reusedCount} 次
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </aside>

        {/* Center: Compact Agent Top Bar + Auto-Scrolling Thread + Bottom Input Dock */}
        <section
          className={`min-w-0 flex-col lg:col-span-5 lg:h-full lg:border-r lg:border-[#E5E6EB] ${
            mobileTab === 'chat'
              ? 'flex h-[calc(100dvh-var(--nav-h)-120px)] min-h-0 lg:h-full'
              : 'hidden lg:flex lg:h-full'
          }`}
        >
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#E5E6EB] px-3 py-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="icon-badge icon-badge-sm">
                <Bot className="h-3.5 w-3.5" />
              </span>
              <span className="truncate text-[13px] font-semibold text-[#1F2329]">
                Kora 智能客服坐席
              </span>
              <span className="hidden items-center gap-1 text-[11px] text-[#8F959E] sm:inline-flex">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                <span className="font-mono">{facts['订单号']}</span>
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => setDocModalOpen(true)}
                title="导入知识文档"
                className="inline-flex h-8 items-center gap-1 rounded-md border border-[#E5E6EB] bg-white px-2 text-[12px] font-medium text-[#4E5358] transition-colors hover:bg-[#F7F8FA] hover:text-[#1F2329]"
              >
                <FileUp className="h-3.5 w-3.5" />
                <span className="hidden xl:inline">导入文档</span>
              </button>
              <button
                type="button"
                onClick={handleArchiveSummary}
                title="生成会话摘要"
                className="inline-flex h-8 items-center gap-1 rounded-md border border-[#E5E6EB] bg-white px-2 text-[12px] font-medium text-[#4E5358] transition-colors hover:bg-[#F7F8FA] hover:text-[#1F2329]"
              >
                <BrainCircuit className="h-3.5 w-3.5" />
                <span className="hidden xl:inline">会话摘要</span>
              </button>
              <button
                type="button"
                onClick={handleNewSession}
                title="新建会话"
                className="inline-flex h-8 items-center gap-1 rounded-md border border-[#E5E6EB] bg-white px-2 text-[12px] font-medium text-[#4E5358] transition-colors hover:bg-[#F7F8FA] hover:text-[#1F2329]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden xl:inline">新建会话</span>
              </button>
              <button
                type="button"
                onClick={() => setArchDrawerOpen(true)}
                title="系统架构与性能指标"
                aria-label="系统架构与性能指标"
                className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#E5E6EB] bg-white text-[#4E5358] transition-colors hover:bg-[#F7F8FA] hover:text-[#1F2329]"
              >
                <Layers className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {pinnedDoc && (
            <div className="flex shrink-0 items-center gap-1.5 border-b border-[#E5E6EB] bg-[#F7F8FA] px-3 py-1.5 text-[11px] text-[#646A73]">
              <Pin className="h-3 w-3 shrink-0 text-[var(--accent)]" />
              <span className="truncate">限定文档：{pinnedDoc.title}</span>
            </div>
          )}

          {/* Chat Thread with Ref Auto-Scroll */}
          <div ref={chatContainerRef} className="flex-1 space-y-4 overflow-y-auto px-3 py-4 sm:px-4">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              const isSelected = selectedMsgId === msg.id;

              return (
                <div key={msg.id} className={`flex gap-2 ${isUser ? 'justify-end' : 'justify-start'}`}>
                  {!isUser && (
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--accent-tint)] text-[var(--accent)]">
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
                    className={`max-w-[86%] rounded-lg px-3.5 py-2.5 text-[14px] leading-relaxed sm:text-[15px] ${
                      isUser
                        ? 'bg-[var(--accent)] text-white'
                        : `border ${
                            isSelected
                              ? 'border-[var(--accent-line)] bg-[var(--accent-tint)]'
                              : 'border-[#E5E6EB] bg-[#F7F8FA] hover:border-[#D0D3D6]'
                          } cursor-pointer transition-colors`
                    }`}
                  >
                    <div className={isUser ? 'text-white' : 'text-[#1F2329]'}>
                      {isUser ? msg.content : renderRichContent(msg)}
                    </div>

                    {!isUser && msg.route && (
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E6EB] pt-1.5 text-[10px] text-[#8F959E]">
                        <div className="flex items-center gap-1.5 whitespace-nowrap">
                          <span
                            className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                              msg.route === 'RAG 文档流' ? 'bg-[var(--accent)]' : 'bg-emerald-500'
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
                            className="shrink-0 whitespace-nowrap font-medium text-[var(--accent)] hover:underline"
                          >
                            引用条款 ({msg.evidences.length})
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {isUser && (
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F0F1F3] text-[#4E5358]">
                      <User className="h-4 w-4" />
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Bottom-Fixed Input Dock with Business Quick Prompts */}
          <div className="shrink-0 border-t border-[#E5E6EB] bg-white p-2.5 sm:p-3">
            <div className="no-scrollbar mb-2 flex gap-1.5 overflow-x-auto">
              {KORA_QUICK_PROMPTS.map((qp) => {
                const Icon = QUICK_PROMPT_ICONS[qp.id];
                return (
                  <button
                    key={qp.id}
                    type="button"
                    onClick={() => sendMessage(qp.prompt)}
                    className="inline-flex min-h-[32px] shrink-0 items-center gap-1.5 rounded-md border border-[#E5E6EB] bg-white px-2.5 py-1 text-[12px] font-medium text-[#4E5358] transition-colors hover:border-[var(--accent-line)] hover:bg-[var(--accent-tint)] hover:text-[var(--accent)]"
                  >
                    {Icon && <Icon className="h-3.5 w-3.5 shrink-0" />}
                    <span>{qp.label}</span>
                  </button>
                );
              })}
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
                className="field-input min-w-0 flex-1 px-3 text-[14px]"
              />
              <button type="submit" className="btn-primary shrink-0 px-3.5 text-xs">
                <Send className="h-3.5 w-3.5" />
                <span>发送</span>
              </button>
            </form>
          </div>
        </section>

        {/* Right: Citation Evidence + Customer Session State */}
        <aside
          className={`min-w-0 lg:col-span-4 lg:h-full lg:overflow-y-auto ${
            mobileTab === 'trace' ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="flex items-center justify-between border-b border-[#E5E6EB] px-3 py-2 lg:hidden">
            <button
              type="button"
              onClick={() => {
                setMobileTab('chat');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex min-h-[32px] items-center gap-1.5 rounded-md border border-[#E5E6EB] bg-white px-2.5 py-1 text-xs font-medium text-[#4E5358] transition-colors hover:bg-[#F7F8FA]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>返回对话</span>
            </button>
            <span className="text-[11px] text-[#8F959E]">引用依据与会话信息</span>
          </div>

          <div className="sticky top-0 z-10 flex gap-1 border-b border-[#E5E6EB] bg-white p-1.5">
            <button
              type="button"
              onClick={() => setRightTab('evidence')}
              className={`flex min-h-[34px] flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-[12px] font-medium transition-colors ${
                rightTab === 'evidence'
                  ? 'bg-[var(--accent)] text-white'
                  : 'text-[#646A73] hover:bg-[#F5F6F8] hover:text-[#1F2329]'
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              <span>引用条款溯源</span>
            </button>
            <button
              type="button"
              onClick={() => setRightTab('memory')}
              className={`flex min-h-[34px] flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-[12px] font-medium transition-colors ${
                rightTab === 'memory'
                  ? 'bg-[var(--accent)] text-white'
                  : 'text-[#646A73] hover:bg-[#F5F6F8] hover:text-[#1F2329]'
              }`}
            >
              <BrainCircuit className="h-3.5 w-3.5" />
              <span>客户画像与摘要</span>
            </button>
          </div>

          {rightTab === 'evidence' ? (
            <div className="space-y-3 p-3.5 text-xs">
              {selectedAssistantMsg?.evidences && selectedAssistantMsg.evidences.length > 0 ? (
                <>
                  <div className="space-y-2">
                    {selectedAssistantMsg.evidences.map((ev: KoraEvidence) => {
                      const active = activeEvidenceIdx === ev.index;
                      return (
                        <div
                          key={ev.index}
                          onClick={() => setActiveEvidenceIdx(ev.index)}
                          className={`cursor-pointer rounded-md border p-3 transition-colors ${
                            active
                              ? 'border-[var(--accent-line)] bg-[var(--accent-tint)]'
                              : 'border-[#E5E6EB] bg-white hover:bg-[#F7F8FA]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex min-w-0 items-center gap-1.5 font-semibold text-[#1F2329]">
                              <span className="rounded bg-[var(--accent)] px-1.5 py-0.5 font-mono text-[10px] text-white">
                                [{ev.index}]
                              </span>
                              <span className="truncate">{ev.docTitle}</span>
                            </span>
                            <span className="shrink-0 font-mono text-[10px] text-[#8F959E]">
                              第 {ev.page} 页
                            </span>
                          </div>

                          <p className="mt-2 leading-relaxed text-[#4E5358]">{ev.quote}</p>

                          <div className="mt-2 flex items-center justify-between border-t border-[#E5E6EB] pt-1.5 font-mono text-[10px] text-[#8F959E] tabular-nums">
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
                    <div className="overflow-hidden rounded-md border border-[#E5E6EB]">
                      <button
                        type="button"
                        onClick={() => setShowRewriteDetail((v) => !v)}
                        className="flex w-full items-center justify-between bg-[#F7F8FA] px-3 py-2 text-left text-[11px] font-medium text-[#646A73] hover:text-[#1F2329]"
                      >
                        <span>查看检索词改写详情</span>
                        {showRewriteDetail ? (
                          <ChevronUp className="h-3.5 w-3.5 text-[#8F959E]" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5 text-[#8F959E]" />
                        )}
                      </button>
                      {showRewriteDetail && (
                        <div className="border-t border-[#E5E6EB] px-3 py-2 text-[11px] text-[#4E5358]">
                          {selectedAssistantMsg.rewrittenQuery}
                        </div>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <div className="rounded-md border border-dashed border-[#E5E6EB] bg-[#F7F8FA] p-5 text-center text-[#646A73]">
                  当前回复为订单业务办理（查物流/改地址/转人工），未引用文档条款。点击带 [1][2]
                  角标的回复可核对政策原文。
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3 p-3.5 text-xs">
              {/* Primary: Customer Entities */}
              <div className="rounded-md border border-[#E5E6EB] p-3">
                <div className="font-semibold text-[#1F2329]">当前会话识别要素</div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {Object.entries(facts).map(([k, v]) => (
                    <span
                      key={k}
                      className="rounded border border-[#E5E6EB] bg-[#F7F8FA] px-2 py-1 text-[11px]"
                    >
                      <strong className="text-[#8F959E]">{k}：</strong>
                      <span className="font-medium text-[#1F2329]">{v}</span>
                    </span>
                  ))}
                </div>
              </div>

              {/* Secondary: Conversation Summary */}
              <div className="rounded-md border border-[#E5E6EB] p-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#1F2329]">会话诉求摘要</span>
                  <span className="font-mono text-[10px] text-[#8F959E]">v{summaryVersion}</span>
                </div>
                <p className="mt-2 rounded bg-[#F7F8FA] p-2.5 text-[11px] leading-relaxed text-[#4E5358]">
                  {incrementalSummary}
                </p>
              </div>

              {/* Collapsible Tertiary Technical State */}
              <div className="overflow-hidden rounded-md border border-[#E5E6EB]">
                <button
                  type="button"
                  onClick={() => setShowContextBudget((v) => !v)}
                  className="flex w-full items-center justify-between bg-[#F7F8FA] px-3 py-2 text-left text-[11px] font-medium text-[#646A73] hover:text-[#1F2329]"
                >
                  <span>上下文窗口容量监控（{tokenUsagePct}%）</span>
                  {showContextBudget ? (
                    <ChevronUp className="h-3.5 w-3.5 text-[#8F959E]" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5 text-[#8F959E]" />
                  )}
                </button>
                {showContextBudget && (
                  <div className="space-y-2 border-t border-[#E5E6EB] px-3 py-2.5 text-[11px] text-[#646A73]">
                    <div className="flex items-center justify-between">
                      <span>距下次自动归档</span>
                      <span className="font-mono font-semibold text-[var(--accent)]">
                        {turnsSinceSummary} / 12 条消息
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E5E6EB]">
                      <div
                        className="h-full rounded-full bg-[var(--accent)] transition-all"
                        style={{ width: `${tokenUsagePct}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2329]/30 p-4"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="导入业务知识文档"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md overflow-hidden rounded-lg border border-[#E5E6EB] bg-white"
          >
            <div className="flex items-center justify-between gap-3 border-b border-[#E5E6EB] px-5 py-3.5">
              <div className="flex min-w-0 items-center gap-2">
                <span className="icon-badge icon-badge-sm">
                  <Link2 className="h-3.5 w-3.5" />
                </span>
                <h3 className="text-[14px] font-semibold text-[#1F2329]">导入业务知识文档</h3>
              </div>
              <button
                type="button"
                onClick={() => setDocModalOpen(false)}
                aria-label="关闭导入窗口"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#8F959E] transition-colors hover:bg-[#F7F8FA] hover:text-[#1F2329]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 p-5 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-[#4E5358]">文档载体</label>
                <div className="flex gap-2">
                  {(['PDF', 'URL'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setNewDocType(t)}
                      className={`flex-1 rounded-md border py-1.5 font-semibold transition-colors ${
                        newDocType === t
                          ? 'border-[var(--accent)] bg-[var(--accent-tint)] text-[var(--accent)]'
                          : 'border-[#E5E6EB] text-[#646A73] hover:bg-[#F7F8FA]'
                      }`}
                    >
                      {t} 文档
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="kora-doc-title"
                  className="mb-1 block font-semibold text-[#4E5358]"
                >
                  文档名称或链接
                </label>
                <input
                  id="kora-doc-title"
                  type="text"
                  value={newDocTitle}
                  onChange={(e) => setNewDocTitle(e.target.value)}
                  className="field-input w-full px-3 text-xs"
                />
              </div>

              <div className="rounded-md border border-[#E5E6EB] bg-[#F7F8FA] p-3 text-[11px] text-[#4E5358]">
                <div className="font-semibold text-[#1F2329]">内容指纹去重机制</div>
                <p className="mt-0.5 text-[#646A73]">
                  导入时自动校验文件指纹，若与在库规范一致则直接关联已有向量索引，避免重复切块入库。
                </p>
                <button
                  type="button"
                  onClick={() => handleIngestDoc(true)}
                  className="mt-2 inline-flex items-center gap-1.5 rounded-md border border-[#E5E6EB] bg-white px-2.5 py-1 font-semibold text-[#4E5358] transition-colors hover:bg-[#F5F6F8]"
                >
                  <CopyCheck className="h-3.5 w-3.5 text-[var(--accent)]" />
                  <span>校验已有文档指纹</span>
                </button>
              </div>
            </div>

            <div className="flex flex-col-reverse gap-2 border-t border-[#E5E6EB] bg-[#F7F8FA] px-5 py-3 sm:flex-row sm:items-center sm:justify-end">
              <button
                type="button"
                onClick={() => setDocModalOpen(false)}
                className="btn-secondary w-full text-xs sm:w-auto"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => handleIngestDoc(false)}
                className="btn-primary w-full text-xs sm:w-auto"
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
