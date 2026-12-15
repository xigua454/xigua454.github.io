import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Code2,
  Database,
  GitFork,
  LayoutDashboard,
  Loader2,
  Lock,
  PieChart as PieChartIcon,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Table2,
  Terminal,
  X,
} from 'lucide-react';
import {
  IDC_DEVICES,
  INCIDENT_RECORDS,
  METRIC_RAG_ENTRIES,
  OPS_ROLES,
  OPS_TABLE_SCHEMAS,
  OPS_WORK_ORDERS,
  detectOpsRegionMention,
  executeOpsQuery,
  isUnrecognizedOpsQuery,
  type OpsQueryExecutionResult,
  type OpsResultRow,
  type OpsRoleId,
} from '../data/opsQueryData';
import {
  ArchDrawerTrigger,
  ArchSpecDrawer,
  FeedbackModal,
  MobileTabCapsule,
  PipelineStepStrip,
  type PipelineRunStatus,
} from '../components/EnterpriseUi';
import { useOverlay } from '../hooks/useOverlay';

const PIE_COLORS = ['#2563EB', '#0EA5E9', '#10B981', '#F59E0B', '#6366F1'];

const QUICK_EXAMPLES: string[] = [
  '上周 P1 级故障有多少起，分布在哪些机房？',
  '查一下华东机房设备在线率最低的是哪个？',
  '统计各机房 P1 故障并关联未闭环工单分布',
  '对比各机房本月与上月故障 MTTA 环比变化并关联未闭环工单',
];

const QUERY_PIPELINE_STEPS = [
  '1. 意图与路由判定',
  '2. 表结构与指标召回',
  '3. 行级权限校验',
  '4. SQL 聚合执行',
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
          <span>占比分布图</span>
        </span>
        <span className="max-w-[170px] truncate text-[10px] font-normal text-slate-400" title={title}>
          {title}
        </span>
      </div>

      <div className="flex flex-col items-center gap-4 sm:flex-row">
        <div className="relative h-32 w-32 shrink-0">
          <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" aria-label="占比分布图">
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
            <span className="text-[9px] text-slate-400">汇总规模</span>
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
  const pipelineRunId = useRef(0);
  useEffect(() => () => { pipelineRunId.current += 1; }, []);
  // Dual-view architecture: Default to 'dashboard' (Observability Overview), second primary view is 'query'
  const [viewMode, setViewMode] = useState<'dashboard' | 'query'>('dashboard');
  const [mobileTab, setMobileTab] = useState<'dashboard' | 'query' | 'schema'>('dashboard');

  const [roleId, setRoleId] = useState<OpsRoleId>('director');
  const currentRole = useMemo(
    () => OPS_ROLES.find((r) => r.id === roleId) ?? OPS_ROLES[0],
    [roleId],
  );

  const handleRoleSelect = (nextRoleId: OpsRoleId) => {
    if (nextRoleId === roleId) return;
    pipelineRunId.current += 1;
    setRoleId(nextRoleId);
    setPipelineStatus('done');
    setPipelineStepIdx(3);
    setAlertModal((prev) => ({ ...prev, open: false }));
    setSuccessModalResult(null);
  };

  // Query state & live 4-step pipeline observability
  const [questionHistory, setQuestionHistory] = useState<string[]>([QUICK_EXAMPLES[0]]);
  const [inputValue, setInputValue] = useState<string>('');
  const [selectedTurnIdx, setSelectedTurnIdx] = useState<number>(0);
  const [pipelineStatus, setPipelineStatus] = useState<PipelineRunStatus>('done');
  const [pipelineStepIdx, setPipelineStepIdx] = useState<number>(3);
  const [pipelineNote, setPipelineNote] = useState<string>('单表直连路由 · 已注入行级权限');

  const [expandedComplexTurns, setExpandedComplexTurns] = useState<Record<number, boolean>>({
    0: true,
    1: true,
    2: true,
  });

  // Feedback modals (Exception & Success with mini-chart)
  const [alertModal, setAlertModal] = useState<{
    open: boolean;
    tone: 'error' | 'warning';
    title: string;
    description: string;
    fallbackQuery?: string;
    fallbackLabel?: string;
  }>({
    open: false,
    tone: 'error',
    title: '',
    description: '',
  });
  const [successModalResult, setSuccessModalResult] = useState<OpsQueryExecutionResult | null>(
    null,
  );

  // Drawers & Modals
  const [archDrawerOpen, setArchDrawerOpen] = useState(false);
  const [ragModalOpen, setRagModalOpen] = useState(false);
  const [dbModalOpen, setDbModalOpen] = useState(false);
  const [dbTab, setDbTab] = useState<'incident_records' | 'idc_devices' | 'ops_work_orders'>(
    'incident_records',
  );

  useOverlay(dbModalOpen, () => setDbModalOpen(false));
  useOverlay(ragModalOpen, () => setRagModalOpen(false));

  const switchPrimaryView = (next: 'dashboard' | 'query') => {
    setViewMode(next);
    setMobileTab(next);
  };

  const handleMobileTabSelect = (tab: 'dashboard' | 'query' | 'schema') => {
    setMobileTab(tab);
    if (tab === 'dashboard' || tab === 'query') {
      setViewMode(tab);
    }
  };

  // Real-time RBAC-filtered Dashboard Metrics & IDC Status
  const dashboardData = useMemo(() => {
    const regionFilter = currentRole.idcFilter;

    const thisMonthInc = INCIDENT_RECORDS.filter(
      (r) =>
        !r.is_drill &&
        (r.period === 'last_7d' || r.period === 'this_month') &&
        (!regionFilter || r.idc_region === regionFilter),
    );
    const lastMonthInc = INCIDENT_RECORDS.filter(
      (r) =>
        !r.is_drill &&
        r.period === 'last_month' &&
        (!regionFilter || r.idc_region === regionFilter),
    );
    const p1Count = thisMonthInc.filter((r) => r.severity_level === 'P1').length;

    const validDevices = IDC_DEVICES.filter(
      (d) => !d.in_maintenance && (!regionFilter || d.idc_region === regionFilter),
    );
    const onlineDevices = validDevices.filter((d) => d.online_status === 1).length;
    const onlineRate = validDevices.length
      ? Number(((onlineDevices / validDevices.length) * 100).toFixed(1))
      : 100;

    const avgMtta = thisMonthInc.length
      ? Number(
          (
            thisMonthInc.reduce((s, r) => s + r.ack_seconds, 0) /
            thisMonthInc.length /
            60
          ).toFixed(1),
        )
      : 0;
    const lastMtta = lastMonthInc.length
      ? Number(
          (
            lastMonthInc.reduce((s, r) => s + r.ack_seconds, 0) /
            lastMonthInc.length /
            60
          ).toFixed(1),
        )
      : 0;
    const mttaDeltaPct =
      lastMtta > 0 ? Number((((avgMtta - lastMtta) / lastMtta) * 100).toFixed(1)) : 0;

    const scopedWorkOrders = OPS_WORK_ORDERS.filter(
      (w) => !regionFilter || w.idc_region === regionFilter,
    );
    const unclosedOrders = scopedWorkOrders.filter(
      (w) => w.order_status !== 'CLOSED' || !w.rca_verified,
    );
    const pendingRcaCount = unclosedOrders.filter(
      (w) => w.order_status === 'FIXED' && !w.rca_verified,
    ).length;

    // Aggregate per-IDC overview rows
    const idcNames = Array.from(
      new Set([
        ...thisMonthInc.map((r) => r.idc_name),
        ...validDevices.map((d) => d.idc_name),
        ...scopedWorkOrders.map((w) => w.idc_name),
      ]),
    );

    const idcRows = idcNames.map((idcName) => {
      const region =
        validDevices.find((d) => d.idc_name === idcName)?.idc_region ??
        thisMonthInc.find((r) => r.idc_name === idcName)?.idc_region ??
        '华北';
      const devs = validDevices.filter((d) => d.idc_name === idcName);
      const idcOnline = devs.length
        ? Number(((devs.filter((d) => d.online_status === 1).length / devs.length) * 100).toFixed(1))
        : 100;
      const incs = thisMonthInc.filter((r) => r.idc_name === idcName);
      const p1 = incs.filter((r) => r.severity_level === 'P1').length;
      const wos = unclosedOrders.filter((w) => w.idc_name === idcName).length;
      const thisIdcMtta = incs.length
        ? Number((incs.reduce((s, r) => s + r.ack_seconds, 0) / incs.length / 60).toFixed(1))
        : 0;
      const lastIncs = lastMonthInc.filter((r) => r.idc_name === idcName);
      const lastIdcMtta = lastIncs.length
        ? Number(
            (lastIncs.reduce((s, r) => s + r.ack_seconds, 0) / lastIncs.length / 60).toFixed(1),
          )
        : 0;

      return {
        region,
        idcName,
        onlineRate: idcOnline,
        offlineCount: devs.filter((d) => d.online_status === 0).length,
        incidentCount: incs.length,
        p1Count: p1,
        unclosedWo: wos,
        thisIdcMtta,
        lastIdcMtta,
      };
    });

    const pieRows: OpsResultRow[] = idcRows
      .filter((r) => r.incidentCount > 0)
      .map((r) => ({
        region: r.region,
        idcName: r.idcName,
        primaryValue: r.incidentCount,
        unit: '起',
        secondaryText: `P1 ${r.p1Count} 起`,
        statusTag: r.p1Count >= 2 ? '重点关注' : '正常监控',
      }));

    // Build dynamic anomaly alerts for one-click drill-down
    const alerts: {
      id: string;
      level: 'critical' | 'warning';
      badge: string;
      title: string;
      detail: string;
      drillQuery: string;
    }[] = [];

    for (const row of idcRows) {
      if (row.onlineRate < 85) {
        alerts.push({
          id: `offline-${row.idcName}`,
          level: 'critical',
          badge: '设备离线告警',
          title: `${row.idcName} 设备在线率跌至 ${row.onlineRate}%`,
          detail: `检测到 ${row.offlineCount} 台非维护期核心节点离线，建议立即核查资产在线分布。`,
          drillQuery: `查一下${row.region}机房设备在线率最低的是哪个？`,
        });
      }
      if (row.p1Count >= 2 || row.unclosedWo >= 2) {
        alerts.push({
          id: `wo-${row.idcName}`,
          level: 'warning',
          badge: '工单积压督办',
          title: `${row.idcName} 累计 ${row.incidentCount} 起故障，${row.unclosedWo} 张工单待闭环`,
          detail: '存在已修复但未通过 RCA 根因复盘的工单，点击下钻联合排查故障与工单。',
          drillQuery: `统计${row.region}机房 P1 故障并关联未闭环工单分布`,
        });
      }
    }

    alerts.push({
      id: 'mtta-mom-audit',
      level: 'warning',
      badge: '时效环比巡检',
      title: '跨月故障响应时长 (MTTA) 与未闭环工单联合巡检',
      detail: '对比各机房本月与上月接单响应耗时变化，定位响应退化机房。',
      drillQuery: '对比各机房本月与上月故障 MTTA 环比变化并关联未闭环工单',
    });

    return {
      totalIncidents: thisMonthInc.length,
      lastMonthCount: lastMonthInc.length,
      p1Count,
      onlineRate,
      onlineDevices,
      totalValidDevices: validDevices.length,
      avgMtta,
      mttaDeltaPct,
      unclosedCount: unclosedOrders.length,
      pendingRcaCount,
      idcRows,
      pieRows,
      alerts: alerts.slice(0, 4),
    };
  }, [currentRole]);

  // Compute all turns live against OPS_DB + currentRole
  const executedTurns = useMemo(
    () => questionHistory.map((q) => executeOpsQuery(q, currentRole)),
    [questionHistory, currentRole],
  );

  const activeTurn = executedTurns[selectedTurnIdx] ?? executedTurns[executedTurns.length - 1];

  // Execute query with 4-step live pipeline observability & exception/success modals
  const runQueryWithPipeline = (rawText: string) => {
    const q = rawText.trim();
    if (!q || pipelineStatus === 'running') return;
    const runId = ++pipelineRunId.current;

    switchPrimaryView('query');
    setInputValue(q);
    setPipelineStatus('running');
    setPipelineStepIdx(0);
    setPipelineNote('正在解析查询意图与复杂度路由...');

    // Step 1 -> Step 2: Schema & Metric Recall check
    setTimeout(() => {
      if (pipelineRunId.current !== runId) return;
      if (isUnrecognizedOpsQuery(q)) {
        setPipelineStatus('error');
        setPipelineStepIdx(1);
        setPipelineNote('未匹配到已注册的运维数据表或指标口径');
        setAlertModal({
          open: true,
          tone: 'warning',
          title: '查询中止：未匹配到运维数据表或指标口径',
          description: `系统在三大核心运维表（故障记录、设备资产、运维工单）及指标库中未检索到与「${q}」关联的字段，已拦截 SQL 生成以防止幻觉查询。`,
          fallbackQuery: QUICK_EXAMPLES[0],
          fallbackLabel: '改用标准故障查询示例',
        });
        return;
      }

      setPipelineStepIdx(1);
      setPipelineNote('已命中目标表结构与指标计算公式...');

      // Step 2 -> Step 3: RBAC Row-Level Security check
      setTimeout(() => {
        if (pipelineRunId.current !== runId) return;
        const mentionedRegion = detectOpsRegionMention(q);
        if (
          currentRole.idcFilter &&
          mentionedRegion &&
          mentionedRegion !== currentRole.idcFilter
        ) {
          setPipelineStatus('error');
          setPipelineStepIdx(2);
          setPipelineNote(`行级权限拦截：禁止跨区访问 ${mentionedRegion} 数据`);
          setAlertModal({
            open: true,
            tone: 'error',
            title: '安全网关拦截：跨辖区越权数据查询',
            description: `当前登录身份为【${currentRole.label}】（行级过滤策略：${currentRole.sqlPredicate}），无权访问「${mentionedRegion}」大区机房明细。请求已在 SQL 执行前阻断并记录审计。`,
            fallbackQuery: `统计${currentRole.idcFilter}机房 P1 故障并关联未闭环工单分布`,
            fallbackLabel: `改查本辖区（${currentRole.idcFilter}）数据`,
          });
          return;
        }

        setPipelineStepIdx(2);
        setPipelineNote(`行级权限校验通过（${currentRole.sqlPredicate}）...`);

        // Step 3 -> Step 4: Execute SQL & Render Feedback Modal
        setTimeout(() => {
          if (pipelineRunId.current !== runId) return;
          setPipelineStepIdx(3);
          const result = executeOpsQuery(q, currentRole);

          setTimeout(() => {
            if (pipelineRunId.current !== runId) return;
            if (result.rows.length === 0) {
              setPipelineStatus('error');
              setPipelineNote('SQL 执行完成 · 命中 0 条记录');
              setAlertModal({
                open: true,
                tone: 'warning',
                title: '查询结果为空',
                description: `在【${currentRole.label}】可见范围内，未检索到满足「${q}」的运维记录，请调整时间范围或故障等级后重试。`,
              });
              return;
            }

            const next = [...questionHistory, q];
            const newIdx = next.length - 1;
            setQuestionHistory(next);
            setSelectedTurnIdx(newIdx);
            setExpandedComplexTurns((exp) => ({ ...exp, [newIdx]: true }));
            setPipelineStatus('done');
            setPipelineNote(
              `${
                result.complexity === 'complex'
                  ? `复杂联查路由（Plan-and-Execute ${result.subTasks.length} 步）`
                  : '简单查询路由（Direct Text2SQL）'
              } · 耗时 ${result.totalLatencyMs}ms`,
            );
            setSuccessModalResult(result);
          }, 180);
        }, 200);
      }, 200);
    }, 180);
  };

  const handleResetHistory = () => {
    pipelineRunId.current += 1;
    setQuestionHistory([QUICK_EXAMPLES[0]]);
    setSelectedTurnIdx(0);
    setInputValue('');
    setPipelineStatus('done');
    setPipelineStepIdx(3);
    setPipelineNote('查询历史已重置');
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6">
      {/* Mobile Sticky 3-Tab Capsule Bar */}
      <MobileTabCapsule
        tabs={[
          { id: 'dashboard', label: '观测大盘' },
          { id: 'query', label: `查询面板 (${executedTurns.length})` },
          { id: 'schema', label: '权限与字典' },
        ]}
        activeTab={mobileTab}
        onSelect={handleMobileTabSelect}
      />

      {/* Top Enterprise Control Bar: View Switcher + RBAC Role + Dictionary/Arch Triggers */}
      <section className="surface-card p-4 sm:p-5">
        <div className="flex flex-col gap-3.5 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            {/* Desktop Primary Dual-View Switcher */}
            <div className="hidden items-center rounded-full bg-slate-100/90 p-1 lg:inline-flex">
              <button
                type="button"
                onClick={() => switchPrimaryView('dashboard')}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
                  viewMode === 'dashboard'
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <LayoutDashboard className="h-3.5 w-3.5" />
                <span>观测大盘</span>
              </button>
              <button
                type="button"
                onClick={() => switchPrimaryView('query')}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
                  viewMode === 'query'
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Terminal className="h-3.5 w-3.5" />
                <span>AI 问数查询</span>
              </button>
            </div>

            {/* RBAC Role Switcher */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                <Lock className="h-3.5 w-3.5 text-blue-600" />
                <span>权限视角</span>
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {OPS_ROLES.map((r) => {
                  const active = r.id === roleId;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => handleRoleSelect(r.id)}
                      className={`min-h-[36px] rounded-full px-3 py-1.5 text-xs font-semibold transition-all ${
                        active
                          ? 'bg-slate-900 text-white shadow-xs'
                          : 'bg-slate-100/80 text-slate-700 hover:bg-slate-200/70'
                      }`}
                    >
                      {r.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setDbModalOpen(true)}
              className="btn-secondary min-h-[38px] px-3 text-xs"
            >
              <Database className="h-3.5 w-3.5 text-emerald-600" />
              <span>运维明细表</span>
            </button>

            <button
              type="button"
              onClick={() => setRagModalOpen(true)}
              className="btn-secondary min-h-[38px] px-3 text-xs"
            >
              <BookOpen className="h-3.5 w-3.5 text-blue-600" />
              <span>指标口径库</span>
            </button>

            <ArchDrawerTrigger onClick={() => setArchDrawerOpen(true)} />
          </div>
        </div>
      </section>

      {/* =====================================================================
          VIEW 1: OBSERVABILITY DASHBOARD (DEFAULT LANDING VIEW)
         ===================================================================== */}
      <div
        className={`mt-6 space-y-6 ${
          mobileTab === 'dashboard'
            ? viewMode === 'dashboard'
              ? 'block'
              : 'block lg:hidden'
            : viewMode === 'dashboard'
              ? 'hidden lg:block'
              : 'hidden'
        }`}
      >
        {/* 4 Core KPI Cards */}
        <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="surface-card p-5">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>本月真实故障</span>
              <span className="rounded-full bg-rose-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-rose-700">
                P1 级 {dashboardData.p1Count} 起
              </span>
            </div>
            <div className="mt-2.5 flex items-baseline gap-1.5">
              <span className="font-mono text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
                {dashboardData.totalIncidents}
              </span>
              <span className="text-xs text-slate-500">起</span>
            </div>
            <p className="mt-2 text-[11px] text-slate-500">
              已剔除演练单 · 上月同期 {dashboardData.lastMonthCount} 起
            </p>
          </div>

          <div className="surface-card p-5">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>核心设备在线率</span>
              <span
                className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
                  dashboardData.onlineRate >= 90
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-amber-50 text-amber-700'
                }`}
              >
                {dashboardData.onlineRate >= 90 ? 'SLA 达标' : '存在离线'}
              </span>
            </div>
            <div className="mt-2.5 flex items-baseline gap-1">
              <span className="font-mono text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
                {dashboardData.onlineRate}%
              </span>
            </div>
            <p className="mt-2 text-[11px] text-slate-500">
              在线 {dashboardData.onlineDevices} / 有效资产 {dashboardData.totalValidDevices} 台
            </p>
          </div>

          <div className="surface-card p-5">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>平均响应时长 (MTTA)</span>
              <span
                className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
                  dashboardData.mttaDeltaPct <= 0
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-rose-50 text-rose-700'
                }`}
              >
                {dashboardData.mttaDeltaPct <= 0
                  ? `环比 ${dashboardData.mttaDeltaPct}%`
                  : `环比 +${dashboardData.mttaDeltaPct}%`}
              </span>
            </div>
            <div className="mt-2.5 flex items-baseline gap-1.5">
              <span className="font-mono text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
                {dashboardData.avgMtta}
              </span>
              <span className="text-xs text-slate-500">分钟</span>
            </div>
            <p className="mt-2 text-[11px] text-slate-500">
              接单响应均值 · 视角：{currentRole.label}
            </p>
          </div>

          <div className="surface-card p-5">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>未闭环运维工单</span>
              <span className="rounded-full bg-amber-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-800">
                缺 RCA {dashboardData.pendingRcaCount} 单
              </span>
            </div>
            <div className="mt-2.5 flex items-baseline gap-1.5">
              <span className="font-mono text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
                {dashboardData.unclosedCount}
              </span>
              <span className="text-xs text-slate-500">单</span>
            </div>
            <p className="mt-2 text-[11px] text-slate-500">
              含处理中及已修复未验收工单
            </p>
          </div>
        </section>

        {/* Charts Row: IDC Health Matrix + Distribution / MTTA Trend */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="surface-card p-5 sm:p-6 lg:col-span-7">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="heading-section">各机房运行健康度与工单负载监控</h2>
                <p className="text-meta mt-0.5">
                  按当前登录角色行级权限（{currentRole.sqlPredicate}）实时聚合
                </p>
              </div>
              <button
                type="button"
                onClick={() => switchPrimaryView('query')}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 transition-colors hover:bg-blue-100"
              >
                <span>进入 AI 问数面板</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="space-y-3">
              {dashboardData.idcRows.map((row) => {
                const healthy = row.onlineRate >= 90 && row.unclosedWo <= 1;
                const critical = row.onlineRate < 80 || row.p1Count >= 2;
                return (
                  <div key={row.idcName} className="surface-panel p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <span
                          className={`h-2 w-2 rounded-full ${
                            critical
                              ? 'bg-rose-500'
                              : healthy
                                ? 'bg-emerald-500'
                                : 'bg-amber-500'
                          }`}
                        />
                        <span className="rounded bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                          {row.region}
                        </span>
                        <span className="font-bold text-slate-900">{row.idcName}</span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] tabular-nums">
                        <span className="text-slate-600">
                          故障 <strong className="text-slate-900">{row.incidentCount}</strong> 起
                          {row.p1Count > 0 && (
                            <span className="ml-1 text-rose-600">(P1:{row.p1Count})</span>
                          )}
                        </span>
                        <span className="text-slate-300">|</span>
                        <span
                          className={
                            row.unclosedWo > 0
                              ? 'font-semibold text-amber-700'
                              : 'text-emerald-700'
                          }
                        >
                          未闭环 {row.unclosedWo} 单
                        </span>
                      </div>
                    </div>

                    <div className="mt-2 flex items-center gap-3">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200">
                        <div
                          className={`h-full rounded-full transition-all ${
                            row.onlineRate < 80
                              ? 'bg-rose-500'
                              : row.onlineRate < 100
                                ? 'bg-amber-500'
                                : 'bg-emerald-500'
                          }`}
                          style={{ width: `${row.onlineRate}%` }}
                        />
                      </div>
                      <span className="w-24 shrink-0 text-right font-mono text-[11px] font-semibold text-slate-700 tabular-nums">
                        在线率 {row.onlineRate}%
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-5 lg:col-span-5">
            <div className="surface-card p-5">
              <OpsPieChart rows={dashboardData.pieRows} title="本月各机房真实故障占比" />
            </div>

            <div className="surface-card p-5">
              <div className="mb-2.5 flex items-center justify-between text-xs">
                <span className="font-bold text-slate-900">本月 vs 上月机房响应 MTTA（分钟）</span>
                <span className="text-[11px] text-slate-400">越短越优</span>
              </div>
              <div className="space-y-2.5">
                {dashboardData.idcRows
                  .filter((r) => r.thisIdcMtta > 0 || r.lastIdcMtta > 0)
                  .slice(0, 4)
                  .map((r) => {
                    const maxMtta = 7;
                    const thisPct = Math.min(100, Math.round((r.thisIdcMtta / maxMtta) * 100));
                    const lastPct = Math.min(100, Math.round((r.lastIdcMtta / maxMtta) * 100));
                    return (
                      <div key={`mtta-${r.idcName}`} className="text-[11px]">
                        <div className="flex items-center justify-between text-slate-700">
                          <span className="font-medium">{r.idcName}</span>
                          <span className="font-mono tabular-nums">
                            本月 <strong className="text-blue-700">{r.thisIdcMtta || '—'}m</strong>{' '}
                            / 上月 {r.lastIdcMtta || '—'}m
                          </span>
                        </div>
                        <div className="mt-1 space-y-1">
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full bg-blue-600"
                              style={{ width: `${thisPct}%` }}
                            />
                          </div>
                          {r.lastIdcMtta > 0 && (
                            <div className="h-1 w-full overflow-hidden rounded-full bg-slate-100">
                              <div
                                className="h-full rounded-full bg-slate-400"
                                style={{ width: `${lastPct}%` }}
                              />
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>
        </section>

        {/* Active Anomaly Alerts -> Click to Drill Down into Query Panel */}
        <section className="surface-card p-5 sm:p-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              <h2 className="text-sm font-bold text-slate-900">异常告警与一键问数诊断</h2>
            </div>
            <span className="text-[11px] text-slate-500">
              点击任意异常项将自动切入「AI 问数查询面板」并触发根因联查
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {dashboardData.alerts.map((al) => (
              <button
                key={al.id}
                type="button"
                onClick={() => runQueryWithPipeline(al.drillQuery)}
                className={`group flex flex-col justify-between rounded-xl border p-3.5 text-left transition-all ${
                  al.level === 'critical'
                    ? 'border-rose-200 bg-rose-50/35 hover:border-rose-300 hover:bg-rose-50/60'
                    : 'border-amber-200 bg-amber-50/30 hover:border-amber-300 hover:bg-amber-50/60'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                        al.level === 'critical'
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {al.badge}
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-blue-700 group-hover:translate-x-0.5 transition-transform">
                      <span>AI 诊断</span>
                      <ArrowRight className="h-3 w-3" />
                    </span>
                  </div>
                  <div className="mt-2 text-xs font-bold text-slate-900">{al.title}</div>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-600">{al.detail}</p>
                </div>
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* =====================================================================
          VIEW 2: AI QUERY PANEL + SCHEMA DICTIONARY
         ===================================================================== */}
      <div
        className={`mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12 ${
          viewMode === 'query' || mobileTab === 'query' || mobileTab === 'schema'
            ? ''
            : 'hidden'
        }`}
      >
        {/* Left Column: RBAC Scope & Schema Linking Dictionary */}
        <aside
          className={`min-w-0 space-y-5 lg:col-span-4 ${
            mobileTab === 'schema'
              ? 'block'
              : viewMode === 'query'
                ? 'hidden lg:block'
                : 'hidden'
          }`}
        >
          <div className="surface-card p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                <span>当前账号行级权限契约</span>
              </div>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700">
                {currentRole.label}
              </span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              {currentRole.description}
            </p>
            <div className="surface-panel mt-3 px-3 py-2 font-mono text-[11px] text-slate-700">
              WHERE {currentRole.sqlPredicate}
            </div>
          </div>

          <div className="surface-card p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                <Table2 className="h-4 w-4 text-blue-600" />
                <span>当前查询关联数据表与字段</span>
              </div>
              <span className="font-mono text-[10px] text-slate-400">
                命中 {activeTurn.recalledTables.length} 张表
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
                          已关联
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

        {/* Right Column: Unified Single Query Box + Live Step Strip + Results Feed */}
        <section
          className={`min-w-0 space-y-5 lg:col-span-8 ${
            mobileTab === 'query'
              ? 'block'
              : viewMode === 'query' && mobileTab !== 'schema'
                ? 'hidden lg:block'
                : 'hidden'
          }`}
        >
          {/* Unified Single Input Card + 4 Quick Examples + Live 4-Step Pipeline Strip */}
          <div className="surface-card p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Terminal className="h-4 w-4 text-blue-600" />
                <h2 className="text-sm font-bold text-slate-900">AI 运维自然语言问数</h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => switchPrimaryView('dashboard')}
                  className="hidden items-center gap-1 text-xs font-medium text-slate-500 hover:text-blue-600 lg:inline-flex"
                >
                  <LayoutDashboard className="h-3.5 w-3.5" />
                  <span>返回观测大盘</span>
                </button>
                <button
                  type="button"
                  onClick={handleResetHistory}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>清空记录</span>
                </button>
              </div>
            </div>

            {/* Single Unified Query Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runQueryWithPipeline(inputValue || QUICK_EXAMPLES[0]);
              }}
              className="mt-3 flex flex-col gap-2 sm:flex-row"
            >
              <input
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder="输入机房故障、设备在线率、MTTA 环比或工单闭环查询指令..."
                className="field-input min-w-0 flex-1 px-4 text-xs"
              />
              <button
                type="submit"
                disabled={pipelineStatus === 'running'}
                aria-busy={pipelineStatus === 'running'}
                className="btn-primary shrink-0 px-5 text-xs"
              >
                {pipelineStatus === 'running' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
                <span>{pipelineStatus === 'running' ? '正在执行...' : '执行查询'}</span>
              </button>
            </form>

            {/* 4 Quick Business Examples Directly Below */}
            <div className="mt-3">
              <div className="mb-1.5 text-[11px] font-medium text-slate-400">快捷查询示例：</div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {QUICK_EXAMPLES.map((qText) => (
                  <button
                    key={qText}
                    type="button"
                    disabled={pipelineStatus === 'running'}
                    onClick={() => runQueryWithPipeline(qText)}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-left text-xs text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50/40 hover:text-blue-800 disabled:opacity-50"
                  >
                    <span className="truncate font-medium">{qText}</span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  </button>
                ))}
              </div>
            </div>

            {/* Real-Time 4-Step Pipeline Observability Strip */}
            <div className="mt-3.5">
              <PipelineStepStrip
                title="查询路由与安全执行链路"
                steps={QUERY_PIPELINE_STEPS}
                activeIdx={pipelineStepIdx}
                status={pipelineStatus}
                summaryText={pipelineNote}
              />
            </div>
          </div>

          {/* Multi-Turn Query Results Feed */}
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
                  className={`surface-card p-5 sm:p-6 transition-all ${
                    selectedTurnIdx === idx
                      ? 'ring-2 ring-blue-500/20'
                      : 'hover:border-slate-300'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[11px] font-bold text-slate-400">
                          #{idx + 1}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            isComplex
                              ? 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200'
                              : 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                          }`}
                        >
                          {isComplex
                            ? `多步规划联查（${turn.subTasks.length} 步子查询）`
                            : '单表直连查询'}
                        </span>
                        <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                          {turn.totalLatencyMs}ms
                        </span>
                      </div>
                      <h3 className="mt-1.5 text-sm font-bold text-slate-900">{turn.question}</h3>
                      <p className="mt-0.5 text-[11px] text-slate-500">路由策略：{turn.routerReason}</p>
                    </div>

                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
                      <ShieldCheck className="h-3 w-3 text-emerald-600" />
                      <span>权限：{currentRole.label}</span>
                    </span>
                  </div>

                  <div className="mt-3 flex items-start gap-2 rounded-lg border border-blue-100 bg-blue-50/40 p-3 text-xs leading-relaxed text-slate-800">
                    <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                    <span>{renderFormattedText(turn.summary)}</span>
                  </div>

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
                          <span>分步执行计划与中间结果（{turn.subTasks.length} 步）</span>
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
                                            <td
                                              key={cIdx}
                                              className="px-2.5 py-1 font-mono text-slate-700"
                                            >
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

                  <div className="mt-3 rounded-lg border border-slate-200 bg-slate-900 p-3 text-slate-100">
                    <div className="mb-1.5 flex items-center justify-between text-[10px]">
                      <span className="inline-flex items-center gap-1 font-mono text-slate-300">
                        <Code2 className="h-3.5 w-3.5 text-blue-400" />
                        <span>执行 SQL（已注入行级过滤谓词）</span>
                      </span>
                      <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-mono text-emerald-300">
                        {currentRole.sqlPredicate}
                      </span>
                    </div>
                    <pre className="overflow-x-auto font-mono text-[11px] leading-relaxed text-blue-100">
                      {turn.finalSql}
                    </pre>
                  </div>

                  <div className="mt-4">
                    <div className="mb-2.5 flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
                        <BarChart3 className="h-4 w-4 text-blue-600" />
                        <span>{turn.chartTitle}</span>
                      </span>
                      <span className="font-mono text-[11px] text-slate-500">
                        共 {turn.rows.length} 条聚合结果
                      </span>
                    </div>

                    {turn.rows.length > 0 && (
                      <>
                        <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
                          <div className="space-y-2 rounded-lg border border-slate-100 bg-slate-50/70 p-3.5">
                            <div className="mb-1 text-[11px] font-semibold text-slate-700">
                              机房指标对比图
                            </div>
                            {turn.rows.map((row) => {
                              const pct = Math.max(
                                8,
                                Math.round((row.primaryValue / maxVal) * 100),
                              );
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
                                  <td className="px-3 py-2 font-medium text-slate-700">
                                    {row.region}
                                  </td>
                                  <td className="px-3 py-2 font-semibold text-slate-900">
                                    {row.idcName}
                                  </td>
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

      {/* Immediate Exception / RBAC Block Alert Modal */}
      <FeedbackModal
        open={alertModal.open}
        tone={alertModal.tone}
        title={alertModal.title}
        description={alertModal.description}
        primaryLabel={alertModal.fallbackLabel ?? '返回修改查询'}
        onPrimary={() => {
          const fb = alertModal.fallbackQuery;
          setAlertModal((prev) => ({ ...prev, open: false }));
          if (fb) {
            runQueryWithPipeline(fb);
          }
        }}
        secondaryLabel={alertModal.fallbackQuery ? '关闭' : undefined}
        onClose={() => setAlertModal((prev) => ({ ...prev, open: false }))}
      />

      {/* Immediate Success Feedback Modal with Lightweight Mini Chart */}
      <FeedbackModal
        open={successModalResult !== null}
        tone="success"
        title="查询执行完成"
        description={
          successModalResult
            ? `已自动路由至「${
                successModalResult.complexity === 'complex'
                  ? `多步规划联查 (${successModalResult.subTasks.length} 步)`
                  : '单表直连查询'
              }」，耗时 ${successModalResult.totalLatencyMs}ms，返回 ${
                successModalResult.rows.length
              } 条机房聚合记录。`
            : ''
        }
        primaryLabel="查看完整 SQL 与报表"
        onClose={() => setSuccessModalResult(null)}
      >
        {successModalResult && (
          <div className="space-y-3">
            <div className="rounded-lg border border-blue-100 bg-blue-50/50 p-2.5 text-[11px] leading-relaxed text-slate-700">
              {renderFormattedText(successModalResult.summary)}
            </div>

            {/* Lightweight Mini Chart inside Success Modal */}
            <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-3">
              <div className="mb-2 flex items-center justify-between text-[11px] font-semibold text-slate-800">
                <span className="inline-flex items-center gap-1.5">
                  <BarChart3 className="h-3.5 w-3.5 text-blue-600" />
                  <span>{successModalResult.chartTitle}</span>
                </span>
                <span className="font-mono text-[10px] text-slate-400">
                  权限：{currentRole.label}
                </span>
              </div>
              <div className="space-y-2">
                {(() => {
                  const maxV = Math.max(
                    ...successModalResult.rows.map((r) => r.primaryValue),
                    1,
                  );
                  return successModalResult.rows.slice(0, 4).map((r) => {
                    const widthPct = Math.max(10, Math.round((r.primaryValue / maxV) * 100));
                    return (
                      <div key={`mini-${r.idcName}`} className="space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-medium text-slate-700">
                            [{r.region}] {r.idcName}
                          </span>
                          <span className="font-mono font-bold text-slate-900 tabular-nums">
                            {r.primaryValue} {r.unit}
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                          <div
                            className="h-full rounded-full bg-blue-600"
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  });
                })()}
              </div>
            </div>
          </div>
        )}
      </FeedbackModal>

      {/* Architecture & Benchmark Drawer */}
      <ArchSpecDrawer
        open={archDrawerOpen}
        onClose={() => setArchDrawerOpen(false)}
        title="OpsQuery 运维数问平台 · 架构与评测指标"
        subtitle="Schema Linking + 指标知识库 RAG + Plan-and-Execute 多步编排"
        metrics={[
          { value: '54% → 78%', label: '多表复杂问数准确率', note: '引入 Schema Linking + 指标 RAG 后提升 24%' },
          { value: '92.0%', label: '生成 SQL 可执行率', note: '50 条跨表/时间切片回归评测集' },
          { value: '82.0%', label: '业务结果准确率', note: '自动对齐剔除演练单/维护设备口径' },
          { value: '100%', label: '大区行级权限隔离', note: '中间件强制注入 idc_region 过滤谓词' },
        ]}
        sections={[
          {
            title: '简单 / 复杂双路径自适应路由',
            badge: 'FastAPI + LangChain',
            items: [
              '单表聚合直连路径（Direct Text2SQL）：低延迟响应高频故障计数与设备在线率查询',
              '多步拆解路径（Plan-and-Execute）：针对跨月环比与跨表关联（故障 × 未闭环工单）自动拆分子 SQL 并传递结构化中间结果',
            ],
          },
          {
            title: 'Schema Linking 与指标口径治理',
            badge: 'Text2SQL RAG',
            items: [
              '表字段业务注释化入库，通过向量检索 + 关键词混合召回消除同名异义字段错配',
              '内置业务口径护栏：故障默认过滤 is_drill=FALSE，在线率默认剔除 in_maintenance=TRUE，工单闭环强制校验 rca_verified=TRUE',
            ],
          },
        ]}
      />

      {/* OPS_DB Raw Data Inspector Modal */}
      {dbModalOpen && (
        <div
          onClick={() => setDbModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="运维业务数据表预览"
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
              <div className="flex min-w-0 items-center gap-2">
                <Database className="h-4 w-4 shrink-0 text-emerald-600" />
                <h3 className="text-sm font-bold text-slate-900">运维业务数据表预览</h3>
              </div>
              <button
                type="button"
                onClick={() => setDbModalOpen(false)}
                aria-label="关闭数据表预览"
                className="shrink-0 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex overflow-x-auto border-b border-slate-200 px-5 pt-2">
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

      {/* Metric Knowledge Base Modal */}
      {ragModalOpen && (
        <div
          onClick={() => setRagModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="运维标准指标口径字典"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
              <div className="flex min-w-0 items-center gap-2">
                <BookOpen className="h-4 w-4 shrink-0 text-blue-600" />
                <h3 className="text-sm font-bold text-slate-900">运维标准指标口径字典</h3>
              </div>
              <button
                type="button"
                onClick={() => setRagModalOpen(false)}
                aria-label="关闭指标口径字典"
                className="shrink-0 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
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
                            当前查询适用
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-[11px] text-slate-400">
                        关联表：{m.tables.join(', ')}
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
