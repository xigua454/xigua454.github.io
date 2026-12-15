import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Code2,
  Database,
  GitFork,
  Loader2,
  Lock,
  PieChart as PieChartIcon,
  Play,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Table2,
  Terminal,
  X,
  Zap,
} from 'lucide-react';
import {
  IDC_DEVICES,
  INCIDENT_RECORDS,
  METRIC_RAG_ENTRIES,
  OPS_PRESET_ITEMS,
  OPS_ROLES,
  OPS_TABLE_SCHEMAS,
  OPS_WORK_ORDERS,
  executeOpsQuery,
  type OpsResultRow,
  type OpsRoleId,
} from '../data/opsQueryData';

const PIE_COLORS = ['#2563EB', '#0EA5E9', '#10B981', '#F59E0B', '#6366F1'];

const FALLBACK_SAMPLES = [
  '查一下华东机房 P2 故障有多少起',
  '查一下华北机房未闭环工单情况',
  '对比各机房本月与上月故障 MTTA 环比变化并关联未闭环工单',
];

const OpsPieChart: React.FC<{ rows: OpsResultRow[]; title: string }> = ({ rows, title }) => {
  const sum = rows.reduce((acc, r) => acc + Math.max(0, r.primaryValue), 0);
  const safeSum = sum > 0 ? sum : 1;
  const radius = 42;
  const circumference = 2 * Math.PI * radius;

  let cumulativePct = 0;
  const slices = rows.map((r, i) => {
    const pct = Math.max(0, r.primaryValue) / safeSum;
    const dashLen = pct * circumference;
    const dashOffset = -cumulativePct * circumference;
    cumulativePct += pct;
    return {
      row: r,
      color: PIE_COLORS[i % PIE_COLORS.length],
      pctText: `${Math.round(pct * 100)}%`,
      dashArray: `${dashLen} ${circumference - dashLen}`,
      dashOffset,
    };
  });

  const unit = rows[0]?.unit ?? '';
  const centerLabel = unit === '%' ? `${rows.length} 个机房` : `${Number(sum.toFixed(1))} ${unit}`;

  return (
    <div className="flex flex-col justify-between rounded-lg border border-slate-100 bg-slate-50/70 p-3.5">
      <div className="mb-2 flex items-center justify-between text-[11px] font-semibold text-slate-700">
        <span className="inline-flex items-center gap-1.5">
          <PieChartIcon className="h-3.5 w-3.5 text-blue-600" />
          <span>占比分布饼图</span>
        </span>
        <span className="max-w-[160px] truncate text-[10px] font-normal text-slate-400" title={title}>
          {title}
        </span>
      </div>

      <div className="flex flex-col items-center gap-4 sm:flex-row">
        <div className="relative h-32 w-32 shrink-0">
          <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" aria-label="占比分布饼图">
            <circle cx="60" cy="60" r={radius} fill="transparent" stroke="#E2E8F0" strokeWidth="18" />
            {slices.map((s) => (
              <circle
                key={s.row.idcName}
                cx="60"
                cy="60"
                r={radius}
                fill="transparent"
                stroke={s.color}
                strokeWidth="18"
                strokeDasharray={s.dashArray}
                strokeDashoffset={s.dashOffset}
              />
            ))}
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="font-mono text-xs font-bold text-slate-900 tabular-nums">
              {centerLabel}
            </span>
            <span className="text-[9px] text-slate-400">总计/分布</span>
          </div>
        </div>

        <div className="min-w-0 flex-1 space-y-1.5">
          {slices.map((s) => (
            <div key={s.row.idcName} className="flex items-center justify-between gap-2 text-[11px]">
              <div className="flex min-w-0 items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-xs"
                  style={{ backgroundColor: s.color }}
                />
                <span className="truncate text-slate-700" title={s.row.idcName}>
                  {s.row.idcName}
                </span>
              </div>
              <span className="shrink-0 font-mono font-semibold text-slate-900 tabular-nums">
                {s.row.primaryValue}
                {s.row.unit} ({s.pctText})
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

function renderFormattedText(text: string): React.ReactNode {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return tokens.map((tok, i) => {
    if (tok.startsWith('**') && tok.endsWith('**')) {
      return (
        <strong key={i} className="font-semibold text-slate-900">
          {tok.slice(2, -2)}
        </strong>
      );
    }
    if (tok.startsWith('`') && tok.endsWith('`')) {
      return (
        <code
          key={i}
          className="mx-0.5 rounded bg-blue-100/70 px-1 py-0.5 font-mono text-[11px] text-blue-800"
        >
          {tok.slice(1, -1)}
        </code>
      );
    }
    return <span key={i}>{tok}</span>;
  });
}

export const OpsQueryWorkbench: React.FC = () => {
  const [mobileTab, setMobileTab] = useState<'query' | 'presets' | 'schema'>('query');
  const [roleId, setRoleId] = useState<OpsRoleId>('director');
  const currentRole = useMemo(
    () => OPS_ROLES.find((r) => r.id === roleId) ?? OPS_ROLES[0],
    [roleId],
  );

  // Multi-turn question history (each turn re-executes dynamically against OPS_DB when role changes)
  const [questionHistory, setQuestionHistory] = useState<string[]>([
    OPS_PRESET_ITEMS[0].question,
  ]);
  const [inputValue, setInputValue] = useState<string>('查一下华东机房 P2 故障有多少起');
  const [selectedTurnIdx, setSelectedTurnIdx] = useState<number>(0);
  const [isExecuting, setIsExecuting] = useState<boolean>(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [expandedComplexTurns, setExpandedComplexTurns] = useState<Record<number, boolean>>({
    0: true,
    1: true,
    2: true,
  });

  // Modals
  const [ragModalOpen, setRagModalOpen] = useState(false);
  const [dbModalOpen, setDbModalOpen] = useState(false);
  const [dbTab, setDbTab] = useState<'incident_records' | 'idc_devices' | 'ops_work_orders'>(
    'incident_records',
  );

  // Compute all turns live against OPS_DB + currentRole
  const executedTurns = useMemo(
    () => questionHistory.map((q) => executeOpsQuery(q, currentRole)),
    [questionHistory, currentRole],
  );

  const activeTurn = executedTurns[selectedTurnIdx] ?? executedTurns[executedTurns.length - 1];

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((curr) => (curr === msg ? null : curr)), 3000);
  };

  const handleAskQuestion = (rawText: string) => {
    const trimmed = rawText.trim();
    const q = trimmed || FALLBACK_SAMPLES[questionHistory.length % FALLBACK_SAMPLES.length];
    setIsExecuting(true);
    setTimeout(() => {
      const next = [...questionHistory, q];
      const newIdx = next.length - 1;
      const previewRes = executeOpsQuery(q, currentRole);
      setQuestionHistory(next);
      setSelectedTurnIdx(newIdx);
      setExpandedComplexTurns((exp) => ({ ...exp, [newIdx]: true }));
      setIsExecuting(false);
      setMobileTab('query');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      showToast(
        `已完成 Q${newIdx + 1}（${
          previewRes.complexity === 'complex' ? '复杂任务 · Plan-and-Execute' : '简单任务 · Direct Text2SQL'
        } · 返回 ${previewRes.rows.length} 行）`,
      );
    }, 280);
  };

  const handleResetChat = () => {
    setQuestionHistory([OPS_PRESET_ITEMS[0].question]);
    setSelectedTurnIdx(0);
    setInputValue('查一下华东机房 P2 故障有多少起');
    showToast('已重置问数历史');
  };

  const simplePresets = OPS_PRESET_ITEMS.filter((p) => p.complexity === 'simple');
  const complexPresets = OPS_PRESET_ITEMS.filter((p) => p.complexity === 'complex');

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
              { id: 'query', label: `问数与结果 (${executedTurns.length})` },
              { id: 'presets', label: '角色与示例' },
              { id: 'schema', label: '表结构与指标' },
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

      {/* Top Bar: RBAC Role Switcher & DB/RAG Inspectors */}
      <section
        className={`rounded-xl border border-slate-200 bg-white p-4 shadow-xs ${
          mobileTab === 'presets' || mobileTab === 'schema' ? 'block' : 'hidden lg:block'
        }`}
      >
        <div className="flex flex-col gap-3.5 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-blue-600" />
              <span className="text-xs font-semibold text-slate-700">当前登录角色（行级权限）：</span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {OPS_ROLES.map((r) => {
                const active = r.id === roleId;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setRoleId(r.id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {r.label}
                  </button>
                );
              })}
            </div>

            <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-[11px] text-slate-600">
              RBAC 谓词：{currentRole.sqlPredicate}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border border-blue-100 bg-blue-50/60 px-3 py-1.5 font-mono text-[11px] text-blue-900 tabular-nums">
              <span>FastAPI + LangChain</span>
              <span className="text-blue-300">|</span>
              <span>Simple / Complex 路由</span>
              <span className="text-blue-300">|</span>
              <span>Schema Linking 54%→78%</span>
            </div>

            <button
              type="button"
              onClick={() => setDbModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
            >
              <Database className="h-3.5 w-3.5 text-emerald-600" />
              <span>查看底层数据表 (OPS_DB)</span>
            </button>

            <button
              type="button"
              onClick={() => setRagModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <BookOpen className="h-3.5 w-3.5 text-blue-600" />
              <span>指标知识库 (RAG)</span>
            </button>
          </div>
        </div>

        <p className="mt-2 text-xs text-slate-500">
          <strong className="text-slate-700">{currentRole.department}：</strong>
          {currentRole.description}（切换角色将实时重算下方所有历史问数结果）
        </p>
      </section>

      {/* Main 2-Column ChatBI Workbench */}
      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left Column: Input, Simple vs Complex Presets & Schema Linking */}
        <aside className="min-w-0 space-y-4 lg:col-span-4">
          <div
            className={`rounded-xl border border-slate-200 bg-white p-4 shadow-xs ${
              mobileTab === 'query' || mobileTab === 'presets' ? 'block' : 'hidden lg:block'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Terminal className="h-4 w-4 text-blue-600" />
                <span>自然语言运维问数</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMobileTab('presets')}
                  className="rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-[10px] font-semibold text-blue-700 lg:hidden"
                >
                  {currentRole.label} · 切换
                </button>
                <button
                  type="button"
                  onClick={handleResetChat}
                  className="inline-flex min-h-[36px] items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-blue-600"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>清空会话</span>
                </button>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAskQuestion(inputValue);
              }}
              className={`mt-3 space-y-2.5 ${mobileTab === 'query' ? 'block' : 'hidden lg:block'}`}
            >
              <textarea
                rows={2}
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder="试试自由提问：查一下华东机房 P2 故障 / 对比华北本月与上月 MTTA 环比..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 text-xs text-slate-900 outline-none focus:border-blue-500 focus:bg-white"
              />
              <button
                type="submit"
                disabled={isExecuting}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {isExecuting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
                <span>{isExecuting ? '正在执行 Text2SQL 查询...' : '发送问题（自动判定简单/复杂路由）'}</span>
              </button>

              <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[11px]">
                <span className="text-slate-400">快捷填入：</span>
                {[
                  '查一下华东机房 P2 故障有多少起',
                  '查一下北京机房未闭环工单',
                  '对比各机房本月与上月故障 MTTA 环比变化并关联未闭环工单',
                ].map((sample, sIdx) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => setInputValue(sample)}
                    className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-medium text-slate-600 hover:border-blue-300 hover:text-blue-700"
                  >
                    {sIdx === 0 ? '华东 P2 故障' : sIdx === 1 ? '北京未闭环工单' : 'MTTA 环比+工单'}
                  </button>
                ))}
              </div>
            </form>

            {/* Grouped Presets: Simple vs Complex */}
            <div
              className={`mt-4 space-y-3 border-t border-slate-100 pt-3 ${
                mobileTab === 'presets' ? 'block' : 'hidden lg:block'
              }`}
            >
              <div>
                <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700">
                  <Zap className="h-3.5 w-3.5" />
                  <span>🟢 简单任务 · Direct Text2SQL 快路径</span>
                </div>
                <div className="space-y-1.5">
                  {simplePresets.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleAskQuestion(p.question)}
                      className="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-left text-xs transition-colors hover:border-emerald-300 hover:bg-emerald-50/40"
                    >
                      <span className="font-medium text-slate-800">{p.question}</span>
                      <Play className="h-3 w-3 shrink-0 text-emerald-600" />
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-indigo-700">
                  <GitFork className="h-3.5 w-3.5" />
                  <span>🟣 复杂任务 · Plan-and-Execute 多步拆解</span>
                </div>
                <div className="space-y-1.5">
                  {complexPresets.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleAskQuestion(p.question)}
                      className="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-left text-xs transition-colors hover:border-indigo-300 hover:bg-indigo-50/40"
                    >
                      <span className="font-medium text-slate-800">{p.question}</span>
                      <Play className="h-3 w-3 shrink-0 text-indigo-600" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Schema Linking Highlight (synced to selected turn) */}
          <div
            className={`rounded-xl border border-slate-200 bg-white p-4 shadow-xs ${
              mobileTab === 'schema' ? 'block' : 'hidden lg:block'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                <Table2 className="h-4 w-4 text-blue-600" />
                <span>Schema Linking 命中表与字段</span>
              </div>
              <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                多表准确率 +24%
              </span>
            </div>

            <div className="mt-3 space-y-2.5">
              {OPS_TABLE_SCHEMAS.map((tbl) => {
                const tableHit = activeTurn.recalledTables.includes(tbl.tableName);
                return (
                  <div
                    key={tbl.tableName}
                    className={`rounded-lg border p-2.5 text-[11px] ${
                      tableHit
                        ? 'border-blue-200 bg-blue-50/35'
                        : 'border-slate-100 bg-slate-50/50 opacity-60'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-slate-900">{tbl.tableName}</span>
                      {tableHit && (
                        <span className="rounded bg-blue-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                          已召回
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-[10px] text-slate-500">{tbl.tableComment}</div>
                    <div className="mt-2 flex flex-wrap gap-1">
                      {tbl.columns.map((col) => {
                        const colHit = tableHit && activeTurn.recalledColumns.includes(col.name);
                        return (
                          <span
                            key={col.name}
                            title={`${col.type} · ${col.comment}`}
                            className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${
                              colHit
                                ? 'bg-blue-600 font-semibold text-white'
                                : 'border border-slate-200 bg-white text-slate-600'
                            }`}
                          >
                            {col.name}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </aside>

        {/* Right Column: Multi-Turn ChatBI Feed (newest first so new answers appear immediately at top) */}
        <section
          className={`min-w-0 space-y-4 lg:col-span-8 ${
            mobileTab === 'query' ? 'block' : 'hidden lg:block'
          }`}
        >
          {isExecuting && (
            <div className="flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs font-semibold text-blue-800">
              <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
              <span>正在执行 Schema Linking、指标 RAG 校验并从 OPS_DB 实时计算图表...</span>
            </div>
          )}

          {[...executedTurns]
            .map((turn, idx) => ({ turn, idx }))
            .reverse()
            .map(({ turn, idx }) => {
            const isComplex = turn.complexity === 'complex';
            const isExpanded = expandedComplexTurns[idx] ?? true;
            const maxVal = Math.max(...turn.rows.map((r) => r.primaryValue), 1);

            return (
              <article
                key={`${idx}-${turn.question}`}
                onClick={() => setSelectedTurnIdx(idx)}
                className={`rounded-xl border bg-white p-5 shadow-xs transition-all ${
                  selectedTurnIdx === idx
                    ? 'border-blue-300 ring-1 ring-blue-100'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                {/* Turn Header & Complexity Router Badge */}
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[11px] font-bold text-slate-400">
                        Q{idx + 1}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          isComplex
                            ? 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200'
                            : 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                        }`}
                      >
                        {isComplex
                          ? `🟣 复杂任务 · Plan-and-Execute（${turn.subTasks.length} 步子任务）`
                          : '🟢 简单任务 · Direct Text2SQL 快路径'}
                      </span>
                      <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                        {turn.totalLatencyMs}ms
                      </span>
                    </div>
                    <h2 className="mt-1.5 text-sm font-bold text-slate-900">{turn.question}</h2>
                    <p className="mt-0.5 text-[11px] text-slate-500">路由依据：{turn.routerReason}</p>
                  </div>

                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
                    <ShieldCheck className="h-3 w-3 text-emerald-600" />
                    <span>视角：{currentRole.label}</span>
                  </span>
                </div>

                {/* Computed Executive Summary */}
                <div className="mt-3 flex items-start gap-2 rounded-lg border border-blue-100 bg-blue-50/40 p-3 text-xs leading-relaxed text-slate-800">
                  <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                  <span>{renderFormattedText(turn.summary)}</span>
                </div>

                {/* Complex Task: Plan-and-Execute Subtasks + Intermediate Tables */}
                {isComplex && turn.subTasks.length > 0 && (
                  <div className="mt-3 rounded-lg border border-indigo-200 bg-indigo-50/25">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setExpandedComplexTurns((prev) => ({ ...prev, [idx]: !isExpanded }));
                      }}
                      className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs font-bold text-indigo-950"
                    >
                      <span className="flex items-center gap-1.5">
                        <GitFork className="h-3.5 w-3.5 text-indigo-600" />
                        <span>
                          Plan-and-Execute 多步拆解与结构化中间结果（{turn.subTasks.length} 步）
                        </span>
                      </span>
                      {isExpanded ? (
                        <ChevronUp className="h-4 w-4 text-indigo-500" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-indigo-500" />
                      )}
                    </button>

                    {isExpanded && (
                      <div className="space-y-3 border-t border-indigo-200/70 p-3.5">
                        {turn.subTasks.map((sub) => (
                          <div
                            key={sub.step}
                            className="rounded-lg border border-slate-200 bg-white p-3 text-xs"
                          >
                            <div className="flex items-center justify-between">
                              <span className="inline-flex items-center gap-1.5 font-bold text-slate-900">
                                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                                <span>{sub.title}</span>
                              </span>
                              <span className="font-mono text-[10px] text-slate-400">
                                {sub.latencyMs}ms
                              </span>
                            </div>
                            <p className="mt-1 text-[11px] text-slate-600">{sub.goal}</p>
                            <pre className="mt-2 overflow-x-auto rounded bg-slate-900 px-2.5 py-1.5 font-mono text-[10px] text-blue-100">
                              {sub.subSql}
                            </pre>
                            {sub.intermediateRows.length > 0 && (
                              <div className="mt-2 overflow-x-auto rounded border border-slate-200">
                                <table className="w-full text-left text-[11px]">
                                  <thead className="bg-slate-50 text-slate-500">
                                    <tr>
                                      {sub.intermediateColumns.map((c) => (
                                        <th key={c} className="px-2.5 py-1 font-semibold">
                                          {c}
                                        </th>
                                      ))}
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100">
                                    {sub.intermediateRows.map((r, rIdx) => (
                                      <tr key={rIdx}>
                                        {r.map((cell, cIdx) => (
                                          <td key={cIdx} className="px-2.5 py-1 font-mono text-slate-700">
                                            {cell}
                                          </td>
                                        ))}
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Final Executed SQL */}
                <div className="mt-3 rounded-lg border border-slate-200 bg-slate-900 p-3 text-slate-100">
                  <div className="mb-1.5 flex items-center justify-between text-[10px]">
                    <span className="inline-flex items-center gap-1 font-mono text-slate-300">
                      <Code2 className="h-3.5 w-3.5 text-blue-400" />
                      <span>
                        {isComplex ? 'Final Synthesis SQL (RBAC Injected)' : 'Direct Text2SQL (RBAC Injected)'}
                      </span>
                    </span>
                    <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-mono text-emerald-300">
                      {currentRole.sqlPredicate}
                    </span>
                  </div>
                  <pre className="overflow-x-auto font-mono text-[11px] leading-relaxed text-blue-100">
                    {turn.finalSql}
                  </pre>
                </div>

                {/* Computed Chart & Result Table */}
                <div className="mt-4">
                  <div className="mb-2.5 flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
                      <BarChart3 className="h-4 w-4 text-blue-600" />
                      <span>{turn.chartTitle}</span>
                    </span>
                    <span className="font-mono text-[11px] text-slate-500">
                      返回 {turn.rows.length} 行（内存表实时计算）
                    </span>
                  </div>

                  {turn.rows.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4 text-center text-xs text-slate-500">
                      当前条件与【{currentRole.label}】权限下暂无命中数据。
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
                        {/* Bar Chart */}
                        <div className="space-y-2 rounded-lg border border-slate-100 bg-slate-50/70 p-3.5">
                          <div className="mb-1 text-[11px] font-semibold text-slate-700">
                            柱状对比图
                          </div>
                          {turn.rows.map((row) => {
                            const pct = Math.max(8, Math.round((row.primaryValue / maxVal) * 100));
                            return (
                              <div key={row.idcName} className="space-y-1">
                                <div className="flex items-center justify-between text-xs">
                                  <span className="font-medium text-slate-800">
                                    <span className="mr-1.5 rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                                      {row.region}
                                    </span>
                                    {row.idcName}
                                  </span>
                                  <span className="font-mono font-bold text-slate-900 tabular-nums">
                                    {row.primaryValue} {row.unit}
                                  </span>
                                </div>
                                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                                  <div
                                    className={`h-full rounded-full transition-all duration-500 ${
                                      isComplex ? 'bg-indigo-600' : 'bg-blue-600'
                                    }`}
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {/* Pie / Donut Chart */}
                        <OpsPieChart rows={turn.rows} title={turn.chartTitle} />
                      </div>

                      <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200">
                        <table className="w-full border-collapse text-left text-xs">
                          <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600">
                            <tr>
                              {turn.columns.map((col) => (
                                <th key={col} className="border-b border-slate-200 px-3 py-2">
                                  {col}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {turn.rows.map((row) => (
                              <tr key={row.idcName} className="hover:bg-slate-50/70">
                                <td className="px-3 py-2 font-medium text-slate-700">{row.region}</td>
                                <td className="px-3 py-2 font-semibold text-slate-900">{row.idcName}</td>
                                <td className="px-3 py-2 font-mono font-bold text-blue-700 tabular-nums">
                                  {row.primaryValue} {row.unit}
                                </td>
                                <td className="px-3 py-2 text-slate-600">{row.secondaryText}</td>
                                <td className="px-3 py-2">
                                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                                    {row.statusTag}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </section>
      </div>

      {/* OPS_DB Raw Data Inspector Modal */}
      {dbModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]">
          <div className="flex max-h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <Database className="h-4 w-4 text-emerald-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  底层内存数据库原始表预览（OPS_DB · 所有查询均基于此表真实计算）
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDbModalOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex border-b border-slate-200 px-5 pt-2">
              {(['incident_records', 'idc_devices', 'ops_work_orders'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setDbTab(t)}
                  className={`border-b-2 px-3 py-2 font-mono text-xs font-semibold ${
                    dbTab === t
                      ? 'border-blue-600 text-blue-700'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-auto p-5 text-xs">
              {dbTab === 'incident_records' && (
                <table className="w-full border-collapse text-left">
                  <thead className="bg-slate-50 font-mono text-[11px] text-slate-600">
                    <tr>
                      <th className="border-b px-2.5 py-2">incident_id</th>
                      <th className="border-b px-2.5 py-2">idc_region</th>
                      <th className="border-b px-2.5 py-2">idc_name</th>
                      <th className="border-b px-2.5 py-2">severity</th>
                      <th className="border-b px-2.5 py-2">ack_sec</th>
                      <th className="border-b px-2.5 py-2">period</th>
                      <th className="border-b px-2.5 py-2">is_drill</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
                    {INCIDENT_RECORDS.map((r) => (
                      <tr key={r.incident_id}>
                        <td className="px-2.5 py-1.5">{r.incident_id}</td>
                        <td className="px-2.5 py-1.5">{r.idc_region}</td>
                        <td className="px-2.5 py-1.5 font-sans">{r.idc_name}</td>
                        <td className="px-2.5 py-1.5 font-bold">{r.severity_level}</td>
                        <td className="px-2.5 py-1.5">{r.ack_seconds}s</td>
                        <td className="px-2.5 py-1.5">{r.period}</td>
                        <td className="px-2.5 py-1.5">{String(r.is_drill)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {dbTab === 'idc_devices' && (
                <table className="w-full border-collapse text-left">
                  <thead className="bg-slate-50 font-mono text-[11px] text-slate-600">
                    <tr>
                      <th className="border-b px-2.5 py-2">device_id</th>
                      <th className="border-b px-2.5 py-2">idc_region</th>
                      <th className="border-b px-2.5 py-2">idc_name</th>
                      <th className="border-b px-2.5 py-2">device_role</th>
                      <th className="border-b px-2.5 py-2">online_status</th>
                      <th className="border-b px-2.5 py-2">in_maintenance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
                    {IDC_DEVICES.map((d) => (
                      <tr key={d.device_id}>
                        <td className="px-2.5 py-1.5">{d.device_id}</td>
                        <td className="px-2.5 py-1.5">{d.idc_region}</td>
                        <td className="px-2.5 py-1.5 font-sans">{d.idc_name}</td>
                        <td className="px-2.5 py-1.5 font-sans">{d.device_role}</td>
                        <td className="px-2.5 py-1.5">{d.online_status}</td>
                        <td className="px-2.5 py-1.5">{String(d.in_maintenance)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {dbTab === 'ops_work_orders' && (
                <table className="w-full border-collapse text-left">
                  <thead className="bg-slate-50 font-mono text-[11px] text-slate-600">
                    <tr>
                      <th className="border-b px-2.5 py-2">order_id</th>
                      <th className="border-b px-2.5 py-2">idc_region</th>
                      <th className="border-b px-2.5 py-2">idc_name</th>
                      <th className="border-b px-2.5 py-2">severity</th>
                      <th className="border-b px-2.5 py-2">order_status</th>
                      <th className="border-b px-2.5 py-2">rca_verified</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
                    {OPS_WORK_ORDERS.map((w) => (
                      <tr key={w.order_id}>
                        <td className="px-2.5 py-1.5">{w.order_id}</td>
                        <td className="px-2.5 py-1.5">{w.idc_region}</td>
                        <td className="px-2.5 py-1.5 font-sans">{w.idc_name}</td>
                        <td className="px-2.5 py-1.5">{w.severity_level}</td>
                        <td className="px-2.5 py-1.5">{w.order_status}</td>
                        <td className="px-2.5 py-1.5">{String(w.rca_verified)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Metric RAG Knowledge Base Modal */}
      {ragModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-blue-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  OpsQuery 指标知识库（向量检索 + 关键词混合召回）
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setRagModalOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[70vh] space-y-3 overflow-y-auto p-5 text-xs">
              {METRIC_RAG_ENTRIES.map((m) => {
                const isHit = activeTurn.recalledMetrics.includes(m.id);
                return (
                  <div
                    key={m.id}
                    className={`rounded-lg border p-3.5 ${
                      isHit ? 'border-blue-400 bg-blue-50/40' : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900">{m.name}</span>
                        {isHit && (
                          <span className="rounded bg-blue-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                            当前问答命中
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                        Dense {m.vectorScore.toFixed(2)} · Keyword {m.keywordScore.toFixed(2)}
                      </span>
                    </div>
                    <pre className="mt-2 overflow-x-auto rounded bg-slate-900 px-3 py-2 font-mono text-[11px] text-emerald-300">
                      {m.formula}
                    </pre>
                    <p className="mt-1.5 text-slate-600">{m.ruleNote}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
