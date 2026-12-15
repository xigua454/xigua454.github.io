export type OpsRoleId = 'director' | 'north_lead' | 'east_lead';
export type RegionName = '华北' | '华东' | '华南' | '西南';
export type TaskComplexity = 'simple' | 'complex';

export interface OpsRole {
  id: OpsRoleId;
  label: string;
  department: string;
  idcFilter: RegionName | null;
  sqlPredicate: string;
  description: string;
}

export interface IncidentRow {
  incident_id: string;
  idc_region: RegionName;
  idc_name: string;
  severity_level: 'P1' | 'P2' | 'P3';
  ack_seconds: number;
  period: 'last_7d' | 'this_month' | 'last_month';
  occurred_at: string;
  is_drill: boolean;
}

export interface DeviceRow {
  device_id: string;
  idc_region: RegionName;
  idc_name: string;
  device_role: string;
  online_status: 0 | 1;
  in_maintenance: boolean;
}

export interface WorkOrderRow {
  order_id: string;
  idc_region: RegionName;
  idc_name: string;
  severity_level: 'P1' | 'P2' | 'P3';
  order_status: 'OPEN' | 'FIXED' | 'CLOSED';
  rca_verified: boolean;
  created_at: string;
}

export interface TableSchemaDef {
  tableName: string;
  tableComment: string;
  columns: { name: string; type: string; comment: string }[];
}

export interface MetricRagEntry {
  id: string;
  name: string;
  formula: string;
  tables: string[];
  vectorScore: number;
  keywordScore: number;
  ruleNote: string;
}

export interface OpsSubTaskResult {
  step: number;
  title: string;
  goal: string;
  latencyMs: number;
  subSql: string;
  intermediateColumns: string[];
  intermediateRows: (string | number)[][];
}

export interface OpsResultRow {
  region: RegionName;
  idcName: string;
  primaryValue: number;
  unit: string;
  secondaryText: string;
  statusTag: string;
}

export interface OpsQueryExecutionResult {
  question: string;
  complexity: TaskComplexity;
  routerReason: string;
  totalLatencyMs: number;
  recalledTables: string[];
  recalledColumns: string[];
  recalledMetrics: string[];
  subTasks: OpsSubTaskResult[];
  finalSql: string;
  chartTitle: string;
  columns: string[];
  rows: OpsResultRow[];
  summary: string;
}

export interface OpsPresetItem {
  id: string;
  complexity: TaskComplexity;
  tag: string;
  question: string;
}

export const OPS_ROLES: OpsRole[] = [
  {
    id: 'director',
    label: '全网运维总监',
    department: '基础设施与稳定性中心',
    idcFilter: null,
    sqlPredicate: '1=1 /* 全网只读视角 */',
    description: '可查询华北、华东、华南、西南四大区域机房全部事件、设备与工单记录。',
  },
  {
    id: 'north_lead',
    label: '华北机房主管',
    department: '华北区机房运维团队',
    idcFilter: '华北',
    sqlPredicate: "idc_region = '华北'",
    description: '仅允许查询华北区域机房数据，FastAPI 权限中间件自动向所有子查询注入行级隔离条件。',
  },
  {
    id: 'east_lead',
    label: '华东机房值班长',
    department: '华东区机房运维团队',
    idcFilter: '华东',
    sqlPredicate: "idc_region = '华东'",
    description: '仅允许查询华东区域机房数据，跨大区记录在 SQL 执行前自动过滤。',
  },
];

export const OPS_TABLE_SCHEMAS: TableSchemaDef[] = [
  {
    tableName: 'incident_records',
    tableComment: '机房故障事件记录表（含 P1/P2/P3 级别与响应耗时）',
    columns: [
      { name: 'incident_id', type: 'VARCHAR(32)', comment: '故障单唯一编号' },
      { name: 'idc_region', type: 'VARCHAR(16)', comment: '所属大区（华北/华东/华南/西南）' },
      { name: 'idc_name', type: 'VARCHAR(64)', comment: '机房名称' },
      { name: 'severity_level', type: 'VARCHAR(8)', comment: '故障等级（P1/P2/P3）' },
      { name: 'ack_seconds', type: 'INT', comment: '接单响应耗时（秒）' },
      { name: 'occurred_at', type: 'TIMESTAMP', comment: '故障发生时间' },
      { name: 'is_drill', type: 'BOOLEAN', comment: '是否演练单' },
    ],
  },
  {
    tableName: 'idc_devices',
    tableComment: '机房核心设备资产在线状态表',
    columns: [
      { name: 'device_id', type: 'VARCHAR(32)', comment: '设备资产编码' },
      { name: 'idc_region', type: 'VARCHAR(16)', comment: '所属大区' },
      { name: 'idc_name', type: 'VARCHAR(64)', comment: '机房名称' },
      { name: 'online_status', type: 'SMALLINT', comment: '在线状态（1=在线，0=离线）' },
      { name: 'in_maintenance', type: 'BOOLEAN', comment: '是否计划维护窗口' },
    ],
  },
  {
    tableName: 'ops_work_orders',
    tableComment: '运维处理工单与 RCA 复盘表',
    columns: [
      { name: 'order_id', type: 'VARCHAR(32)', comment: '工单编号' },
      { name: 'idc_region', type: 'VARCHAR(16)', comment: '所属大区' },
      { name: 'idc_name', type: 'VARCHAR(64)', comment: '机房名称' },
      { name: 'severity_level', type: 'VARCHAR(8)', comment: '关联故障等级' },
      { name: 'order_status', type: 'VARCHAR(16)', comment: '状态（OPEN/FIXED/CLOSED）' },
      { name: 'rca_verified', type: 'BOOLEAN', comment: '是否通过 RCA 复盘验收' },
    ],
  },
];

export const METRIC_RAG_ENTRIES: MetricRagEntry[] = [
  {
    id: 'm-p1',
    name: '真实故障事件统计口径',
    formula: 'COUNT(*) WHERE is_drill = FALSE',
    tables: ['incident_records'],
    vectorScore: 0.94,
    keywordScore: 0.96,
    ruleNote: '所有故障统计均需剔除演练单（is_drill=TRUE）。',
  },
  {
    id: 'm-online',
    name: '设备在线率计算公式',
    formula: 'SUM(online_status) * 100.0 / COUNT(*)（剔除 in_maintenance=TRUE）',
    tables: ['idc_devices'],
    vectorScore: 0.95,
    keywordScore: 0.91,
    ruleNote: '计划内割接维护设备不计入离线惩罚。',
  },
  {
    id: 'm-mtta',
    name: '平均响应时长 MTTA',
    formula: 'ROUND(AVG(ack_seconds) / 60.0, 1)（单位：分钟）',
    tables: ['incident_records'],
    vectorScore: 0.9,
    keywordScore: 0.89,
    ruleNote: '按时间窗口聚合对比本月与上月响应效率。',
  },
  {
    id: 'm-close',
    name: '工单未闭环判定条件',
    formula: "order_status <> 'CLOSED' OR rca_verified = FALSE",
    tables: ['ops_work_orders'],
    vectorScore: 0.92,
    keywordScore: 0.94,
    ruleNote: '仅标记 FIXED 但未通过 RCA 复盘的工单仍视作未闭环。',
  },
];

// Real In-Memory Ops Database (OPS_DB)
export const INCIDENT_RECORDS: IncidentRow[] = [
  // last_7d (also belongs to this_month)
  { incident_id: 'INC-9001', idc_region: '华北', idc_name: '北京亦庄 A1 机房', severity_level: 'P1', ack_seconds: 165, period: 'last_7d', occurred_at: '2026-12-12 03:12', is_drill: false },
  { incident_id: 'INC-9002', idc_region: '华北', idc_name: '北京亦庄 A1 机房', severity_level: 'P1', ack_seconds: 195, period: 'last_7d', occurred_at: '2026-12-10 14:40', is_drill: false },
  { incident_id: 'INC-9003', idc_region: '华北', idc_name: '张家口怀来 B2 机房', severity_level: 'P1', ack_seconds: 240, period: 'last_7d', occurred_at: '2026-12-09 22:05', is_drill: false },
  { incident_id: 'INC-9004', idc_region: '华北', idc_name: '北京亦庄 A1 机房', severity_level: 'P1', ack_seconds: 90, period: 'last_7d', occurred_at: '2026-12-11 10:00', is_drill: true }, // drill excluded
  { incident_id: 'INC-9005', idc_region: '华东', idc_name: '上海嘉定 C1 机房', severity_level: 'P1', ack_seconds: 150, period: 'last_7d', occurred_at: '2026-12-13 08:25', is_drill: false },
  { incident_id: 'INC-9006', idc_region: '华东', idc_name: '杭州萧山 E2 机房', severity_level: 'P1', ack_seconds: 185, period: 'last_7d', occurred_at: '2026-12-11 19:45', is_drill: false },
  { incident_id: 'INC-9007', idc_region: '华南', idc_name: '深圳宝安 D3 机房', severity_level: 'P1', ack_seconds: 130, period: 'last_7d', occurred_at: '2026-12-12 16:10', is_drill: false },
  { incident_id: 'INC-9008', idc_region: '华东', idc_name: '上海嘉定 C1 机房', severity_level: 'P2', ack_seconds: 310, period: 'last_7d', occurred_at: '2026-12-12 11:20', is_drill: false },
  { incident_id: 'INC-9009', idc_region: '华东', idc_name: '杭州萧山 E2 机房', severity_level: 'P2', ack_seconds: 290, period: 'last_7d', occurred_at: '2026-12-09 15:18', is_drill: false },
  { incident_id: 'INC-9010', idc_region: '华北', idc_name: '廊坊云谷 B1 机房', severity_level: 'P2', ack_seconds: 340, period: 'last_7d', occurred_at: '2026-12-10 09:30', is_drill: false },
  { incident_id: 'INC-9011', idc_region: '西南', idc_name: '成都高新 F1 机房', severity_level: 'P2', ack_seconds: 260, period: 'last_7d', occurred_at: '2026-12-11 17:02', is_drill: false },
  // this_month (earlier in month)
  { incident_id: 'INC-8821', idc_region: '华北', idc_name: '北京亦庄 A1 机房', severity_level: 'P1', ack_seconds: 210, period: 'this_month', occurred_at: '2026-12-03 04:10', is_drill: false },
  { incident_id: 'INC-8822', idc_region: '华北', idc_name: '廊坊云谷 B1 机房', severity_level: 'P2', ack_seconds: 280, period: 'this_month', occurred_at: '2026-12-04 13:55', is_drill: false },
  { incident_id: 'INC-8823', idc_region: '华东', idc_name: '杭州萧山 E2 机房', severity_level: 'P2', ack_seconds: 330, period: 'this_month', occurred_at: '2026-12-02 21:40', is_drill: false },
  { incident_id: 'INC-8824', idc_region: '华南', idc_name: '深圳宝安 D3 机房', severity_level: 'P3', ack_seconds: 420, period: 'this_month', occurred_at: '2026-12-05 11:10', is_drill: false },
  // last_month (for MoM comparison)
  { incident_id: 'INC-8501', idc_region: '华北', idc_name: '北京亦庄 A1 机房', severity_level: 'P1', ack_seconds: 270, period: 'last_month', occurred_at: '2026-11-18 02:15', is_drill: false },
  { incident_id: 'INC-8502', idc_region: '华北', idc_name: '张家口怀来 B2 机房', severity_level: 'P1', ack_seconds: 220, period: 'last_month', occurred_at: '2026-11-22 19:00', is_drill: false },
  { incident_id: 'INC-8503', idc_region: '华东', idc_name: '上海嘉定 C1 机房', severity_level: 'P1', ack_seconds: 215, period: 'last_month', occurred_at: '2026-11-14 07:45', is_drill: false },
  { incident_id: 'INC-8504', idc_region: '华东', idc_name: '杭州萧山 E2 机房', severity_level: 'P2', ack_seconds: 360, period: 'last_month', occurred_at: '2026-11-25 16:30', is_drill: false },
  { incident_id: 'INC-8505', idc_region: '华南', idc_name: '深圳宝安 D3 机房', severity_level: 'P1', ack_seconds: 195, period: 'last_month', occurred_at: '2026-11-19 23:10', is_drill: false },
  { incident_id: 'INC-8506', idc_region: '西南', idc_name: '成都高新 F1 机房', severity_level: 'P2', ack_seconds: 300, period: 'last_month', occurred_at: '2026-11-21 12:40', is_drill: false },
];

export const IDC_DEVICES: DeviceRow[] = [
  { device_id: 'DEV-BJ-01', idc_region: '华北', idc_name: '北京亦庄 A1 机房', device_role: '核心交换机', online_status: 1, in_maintenance: false },
  { device_id: 'DEV-BJ-02', idc_region: '华北', idc_name: '北京亦庄 A1 机房', device_role: 'GPU 计算节点', online_status: 1, in_maintenance: false },
  { device_id: 'DEV-BJ-03', idc_region: '华北', idc_name: '北京亦庄 A1 机房', device_role: '存储网关', online_status: 1, in_maintenance: false },
  { device_id: 'DEV-BJ-04', idc_region: '华北', idc_name: '北京亦庄 A1 机房', device_role: '接入交换机', online_status: 0, in_maintenance: true }, // maintenance excluded
  { device_id: 'DEV-LF-01', idc_region: '华北', idc_name: '廊坊云谷 B1 机房', device_role: '汇聚交换机', online_status: 1, in_maintenance: false },
  { device_id: 'DEV-LF-02', idc_region: '华北', idc_name: '廊坊云谷 B1 机房', device_role: '计算节点', online_status: 1, in_maintenance: false },
  { device_id: 'DEV-LF-03', idc_region: '华北', idc_name: '廊坊云谷 B1 机房', device_role: '计算节点', online_status: 0, in_maintenance: false },
  { device_id: 'DEV-LF-04', idc_region: '华北', idc_name: '廊坊云谷 B1 机房', device_role: '边界防火墙', online_status: 1, in_maintenance: false },
  { device_id: 'DEV-SH-01', idc_region: '华东', idc_name: '上海嘉定 C1 机房', device_role: '核心交换机', online_status: 1, in_maintenance: false },
  { device_id: 'DEV-SH-02', idc_region: '华东', idc_name: '上海嘉定 C1 机房', device_role: 'GPU 计算节点', online_status: 1, in_maintenance: false },
  { device_id: 'DEV-SH-03', idc_region: '华东', idc_name: '上海嘉定 C1 机房', device_role: '负载均衡器', online_status: 1, in_maintenance: false },
  { device_id: 'DEV-HZ-01', idc_region: '华东', idc_name: '杭州萧山 E2 机房', device_role: '汇聚交换机', online_status: 0, in_maintenance: false },
  { device_id: 'DEV-HZ-02', idc_region: '华东', idc_name: '杭州萧山 E2 机房', device_role: '计算节点', online_status: 0, in_maintenance: false },
  { device_id: 'DEV-HZ-03', idc_region: '华东', idc_name: '杭州萧山 E2 机房', device_role: '存储节点', online_status: 1, in_maintenance: false },
  { device_id: 'DEV-HZ-04', idc_region: '华东', idc_name: '杭州萧山 E2 机房', device_role: '计算节点', online_status: 1, in_maintenance: false },
  { device_id: 'DEV-HZ-05', idc_region: '华东', idc_name: '杭州萧山 E2 机房', device_role: '接入交换机', online_status: 0, in_maintenance: true }, // maintenance excluded
  { device_id: 'DEV-SZ-01', idc_region: '华南', idc_name: '深圳宝安 D3 机房', device_role: '核心交换机', online_status: 1, in_maintenance: false },
  { device_id: 'DEV-SZ-02', idc_region: '华南', idc_name: '深圳宝安 D3 机房', device_role: '计算节点', online_status: 1, in_maintenance: false },
  { device_id: 'DEV-CD-01', idc_region: '西南', idc_name: '成都高新 F1 机房', device_role: '核心交换机', online_status: 1, in_maintenance: false },
  { device_id: 'DEV-CD-02', idc_region: '西南', idc_name: '成都高新 F1 机房', device_role: '计算节点', online_status: 1, in_maintenance: false },
];

export const OPS_WORK_ORDERS: WorkOrderRow[] = [
  { order_id: 'WO-301', idc_region: '华北', idc_name: '北京亦庄 A1 机房', severity_level: 'P1', order_status: 'OPEN', rca_verified: false, created_at: '2026-12-12' },
  { order_id: 'WO-302', idc_region: '华北', idc_name: '北京亦庄 A1 机房', severity_level: 'P1', order_status: 'FIXED', rca_verified: false, created_at: '2026-12-10' },
  { order_id: 'WO-303', idc_region: '华北', idc_name: '北京亦庄 A1 机房', severity_level: 'P1', order_status: 'CLOSED', rca_verified: true, created_at: '2026-12-03' },
  { order_id: 'WO-304', idc_region: '华北', idc_name: '廊坊云谷 B1 机房', severity_level: 'P2', order_status: 'OPEN', rca_verified: false, created_at: '2026-12-10' },
  { order_id: 'WO-305', idc_region: '华北', idc_name: '张家口怀来 B2 机房', severity_level: 'P1', order_status: 'CLOSED', rca_verified: true, created_at: '2026-12-09' },
  { order_id: 'WO-306', idc_region: '华东', idc_name: '上海嘉定 C1 机房', severity_level: 'P1', order_status: 'FIXED', rca_verified: false, created_at: '2026-12-13' },
  { order_id: 'WO-307', idc_region: '华东', idc_name: '杭州萧山 E2 机房', severity_level: 'P1', order_status: 'OPEN', rca_verified: false, created_at: '2026-12-11' },
  { order_id: 'WO-308', idc_region: '华东', idc_name: '杭州萧山 E2 机房', severity_level: 'P2', order_status: 'OPEN', rca_verified: false, created_at: '2026-12-09' },
  { order_id: 'WO-309', idc_region: '华南', idc_name: '深圳宝安 D3 机房', severity_level: 'P1', order_status: 'FIXED', rca_verified: false, created_at: '2026-12-12' },
  { order_id: 'WO-310', idc_region: '西南', idc_name: '成都高新 F1 机房', severity_level: 'P2', order_status: 'CLOSED', rca_verified: true, created_at: '2026-12-11' },
];

export const OPS_PRESET_ITEMS: OpsPresetItem[] = [
  {
    id: 'simple-p1',
    complexity: 'simple',
    tag: '简单任务 · 单表聚合',
    question: '上周 P1 级故障有多少起，分布在哪些机房？',
  },
  {
    id: 'simple-online',
    complexity: 'simple',
    tag: '简单任务 · 公式指标',
    question: '哪个机房的设备在线率最低？',
  },
  {
    id: 'complex-join',
    complexity: 'complex',
    tag: '复杂任务 · 多表关联',
    question: '统计各机房 P1 故障并关联未闭环工单分布',
  },
  {
    id: 'complex-mom',
    complexity: 'complex',
    tag: '复杂任务 · 环比对比',
    question: '对比各机房本月与上月故障 MTTA 环比变化并关联未闭环工单',
  },
];

function detectRegionFilter(q: string): RegionName | null {
  if (q.includes('华北') || q.includes('北京') || q.includes('廊坊') || q.includes('张家口')) return '华北';
  if (q.includes('华东') || q.includes('上海') || q.includes('杭州')) return '华东';
  if (q.includes('华南') || q.includes('深圳')) return '华南';
  if (q.includes('西南') || q.includes('成都')) return '西南';
  return null;
}

function detectSeverity(q: string): 'P1' | 'P2' | 'P3' | null {
  const upper = q.toUpperCase();
  if (upper.includes('P1')) return 'P1';
  if (upper.includes('P2')) return 'P2';
  if (upper.includes('P3')) return 'P3';
  return null;
}

export function detectOpsRegionMention(q: string): RegionName | null {
  return detectRegionFilter(q);
}

export function isUnrecognizedOpsQuery(q: string): boolean {
  const keywords = [
    '故障',
    'p1',
    'p2',
    'p3',
    '设备',
    '在线',
    '离线',
    '工单',
    '闭环',
    'rca',
    'mtta',
    '响应',
    '机房',
    '华北',
    '华东',
    '华南',
    '西南',
    '北京',
    '上海',
    '杭州',
    '深圳',
    '成都',
    '廊坊',
    '张家口',
  ];
  const lower = q.toLowerCase();
  return !keywords.some((k) => lower.includes(k));
}

export function executeOpsQuery(rawQuestion: string, role: OpsRole): OpsQueryExecutionResult {
  const question = rawQuestion.trim();
  const parsedRegion = detectRegionFilter(question);
  const effectiveRegion: RegionName | null = role.idcFilter ?? parsedRegion;
  const severity = detectSeverity(question);

  const isMultiTableOrMoM =
    question.includes('关联') ||
    question.includes('并且') ||
    question.includes('同时') ||
    question.includes('综合') ||
    question.includes('环比') ||
    question.includes('对比') ||
    (question.includes('故障') && question.includes('工单')) ||
    (question.includes('在线率') && question.includes('工单'));

  const rbacWhere = role.sqlPredicate;
  const extraRegionNote =
    parsedRegion && role.idcFilter && parsedRegion !== role.idcFilter
      ? `（注：您询问了${parsedRegion}，但当前角色【${role.label}】行级权限强制隔离为 ${role.idcFilter}）`
      : '';

  // 1. COMPLEX TASK: MoM MTTA + Unclosed Work Orders
  if (isMultiTableOrMoM && (question.includes('环比') || question.includes('mtta') || question.includes('MTTA') || question.includes('响应'))) {
    const thisMonthInc = INCIDENT_RECORDS.filter(
      (r) =>
        !r.is_drill &&
        (r.period === 'last_7d' || r.period === 'this_month') &&
        (!effectiveRegion || r.idc_region === effectiveRegion) &&
        (!severity || r.severity_level === severity),
    );
    const lastMonthInc = INCIDENT_RECORDS.filter(
      (r) =>
        !r.is_drill &&
        r.period === 'last_month' &&
        (!effectiveRegion || r.idc_region === effectiveRegion) &&
        (!severity || r.severity_level === severity),
    );
    const unclosedWo = OPS_WORK_ORDERS.filter(
      (w) =>
        (w.order_status !== 'CLOSED' || !w.rca_verified) &&
        (!effectiveRegion || w.idc_region === effectiveRegion),
    );

    const idcMap = new Map<string, { region: RegionName; thisSum: number; thisCnt: number; lastSum: number; lastCnt: number; woCnt: number }>();
    for (const r of thisMonthInc) {
      const cur = idcMap.get(r.idc_name) ?? { region: r.idc_region, thisSum: 0, thisCnt: 0, lastSum: 0, lastCnt: 0, woCnt: 0 };
      cur.thisSum += r.ack_seconds;
      cur.thisCnt += 1;
      idcMap.set(r.idc_name, cur);
    }
    for (const r of lastMonthInc) {
      const cur = idcMap.get(r.idc_name) ?? { region: r.idc_region, thisSum: 0, thisCnt: 0, lastSum: 0, lastCnt: 0, woCnt: 0 };
      cur.lastSum += r.ack_seconds;
      cur.lastCnt += 1;
      idcMap.set(r.idc_name, cur);
    }
    for (const w of unclosedWo) {
      const cur = idcMap.get(w.idc_name) ?? { region: w.idc_region, thisSum: 0, thisCnt: 0, lastSum: 0, lastCnt: 0, woCnt: 0 };
      cur.woCnt += 1;
      idcMap.set(w.idc_name, cur);
    }

    const sub1Rows = Array.from(idcMap.entries()).map(([idc, v]) => [
      v.region,
      idc,
      v.thisCnt ? `${(v.thisSum / v.thisCnt / 60).toFixed(1)} 分钟` : '—',
      v.lastCnt ? `${(v.lastSum / v.lastCnt / 60).toFixed(1)} 分钟` : '—',
    ]);
    const sub2Rows = Array.from(idcMap.entries())
      .filter(([, v]) => v.woCnt > 0)
      .map(([idc, v]) => [v.region, idc, v.woCnt]);

    const rows: OpsResultRow[] = Array.from(idcMap.entries())
      .map(([idcName, v]) => {
        const thisMin = v.thisCnt ? Number((v.thisSum / v.thisCnt / 60).toFixed(1)) : 0;
        const lastMin = v.lastCnt ? Number((v.lastSum / v.lastCnt / 60).toFixed(1)) : 0;
        const delta = lastMin > 0 && thisMin > 0 ? Number((((thisMin - lastMin) / lastMin) * 100).toFixed(1)) : 0;
        return {
          region: v.region,
          idcName,
          primaryValue: thisMin,
          unit: '分钟',
          secondaryText: `上月 ${lastMin || '—'} 分钟 (${delta <= 0 ? `缩短 ${Math.abs(delta)}%` : `上升 ${delta}%`}) · 未闭环 ${v.woCnt} 单`,
          statusTag: v.woCnt >= 2 ? 'MTTA + 工单双高关注' : delta <= 0 ? '响应提速' : '响应变慢',
        };
      })
      .sort((a, b) => a.primaryValue - b.primaryValue);

    return {
      question,
      complexity: 'complex',
      routerReason: '检测到「跨月环比时间切片 + 跨表关联未闭环工单」，路由至 Plan-and-Execute 多步编排引擎',
      totalLatencyMs: 695,
      recalledTables: ['incident_records', 'ops_work_orders'],
      recalledColumns: ['idc_region', 'idc_name', 'ack_seconds', 'occurred_at', 'order_status', 'rca_verified'],
      recalledMetrics: ['m-mtta', 'm-close'],
      subTasks: [
        {
          step: 1,
          title: '子任务 1：提取本月 vs 上月有效故障 MTTA',
          goal: '按机房分组计算本月与上月 AVG(ack_seconds)/60.0',
          latencyMs: 245,
          subSql: `SELECT idc_region, idc_name, ROUND(AVG(ack_seconds)/60.0, 1) AS mtta_min FROM incident_records WHERE is_drill = FALSE AND (${rbacWhere}) GROUP BY idc_region, idc_name;`,
          intermediateColumns: ['大区', '机房', '本月 MTTA', '上月 MTTA'],
          intermediateRows: sub1Rows,
        },
        {
          step: 2,
          title: '子任务 2：检索未完成 RCA 闭环工单',
          goal: "应用指标公式 order_status <> 'CLOSED' OR rca_verified = FALSE",
          latencyMs: 210,
          subSql: `SELECT idc_region, idc_name, COUNT(*) AS unclosed_cnt FROM ops_work_orders WHERE (order_status <> 'CLOSED' OR rca_verified = FALSE) AND (${rbacWhere}) GROUP BY idc_region, idc_name;`,
          intermediateColumns: ['大区', '机房', '未闭环工单数'],
          intermediateRows: sub2Rows,
        },
      ],
      finalSql: `WITH mtta_cte AS (
  SELECT idc_region, idc_name, ROUND(AVG(CASE WHEN occurred_at >= '2026-12-01' THEN ack_seconds END)/60.0, 1) AS this_mtta,
         ROUND(AVG(CASE WHEN occurred_at < '2026-12-01' THEN ack_seconds END)/60.0, 1) AS last_mtta
  FROM incident_records WHERE is_drill = FALSE AND (${rbacWhere}) GROUP BY idc_region, idc_name
), wo_cte AS (
  SELECT idc_name, COUNT(*) AS unclosed_cnt FROM ops_work_orders
  WHERE (order_status <> 'CLOSED' OR rca_verified = FALSE) AND (${rbacWhere}) GROUP BY idc_name
)
SELECT m.*, COALESCE(w.unclosed_cnt, 0) AS unclosed_cnt FROM mtta_cte m LEFT JOIN wo_cte w ON m.idc_name = w.idc_name;`,
      chartTitle: '各机房本月平均响应时长 MTTA（分钟）及关联未闭环工单',
      columns: ['大区', '机房名称', '本月 MTTA', '环比与关联工单', '综合判断'],
      rows,
      summary: `已通过 **Plan-and-Execute** 拆分为 2 步子查询并聚合中间结果：在【${role.label}】权限内${extraRegionNote}，共覆盖 ${rows.length} 个机房，当前累计关联未闭环工单 **${unclosedWo.length} 单**。`,
    };
  }

  // 2. COMPLEX TASK: Multi-table JOIN (Incidents/Devices + Unclosed Work Orders)
  if (isMultiTableOrMoM) {
    const targetSev = severity ?? 'P1';
    const matchingInc = INCIDENT_RECORDS.filter(
      (r) =>
        !r.is_drill &&
        r.severity_level === targetSev &&
        (!effectiveRegion || r.idc_region === effectiveRegion),
    );
    const matchingWo = OPS_WORK_ORDERS.filter(
      (w) =>
        (w.order_status !== 'CLOSED' || !w.rca_verified) &&
        (!effectiveRegion || w.idc_region === effectiveRegion),
    );

    const map = new Map<string, { region: RegionName; incCnt: number; woCnt: number; fixedNoRca: number }>();
    for (const r of matchingInc) {
      const cur = map.get(r.idc_name) ?? { region: r.idc_region, incCnt: 0, woCnt: 0, fixedNoRca: 0 };
      cur.incCnt += 1;
      map.set(r.idc_name, cur);
    }
    for (const w of matchingWo) {
      const cur = map.get(w.idc_name) ?? { region: w.idc_region, incCnt: 0, woCnt: 0, fixedNoRca: 0 };
      cur.woCnt += 1;
      if (w.order_status === 'FIXED' && !w.rca_verified) cur.fixedNoRca += 1;
      map.set(w.idc_name, cur);
    }

    const sub1Rows = Array.from(map.entries()).map(([idc, v]) => [v.region, idc, v.incCnt]);
    const sub2Rows = Array.from(map.entries()).map(([idc, v]) => [v.region, idc, v.woCnt, v.fixedNoRca]);

    const rows: OpsResultRow[] = Array.from(map.entries())
      .map(([idcName, v]) => ({
        region: v.region,
        idcName,
        primaryValue: v.woCnt,
        unit: '单',
        secondaryText: `关联 ${targetSev} 故障 ${v.incCnt} 起 · 其中 ${v.fixedNoRca} 单未完成 RCA 复盘`,
        statusTag: v.woCnt >= 2 ? '高优督办' : v.woCnt === 1 ? '跟踪闭环' : '已全部闭环',
      }))
      .sort((a, b) => b.primaryValue - a.primaryValue);

    return {
      question,
      complexity: 'complex',
      routerReason: '检测到「多表联合关联（incident_records × ops_work_orders）」，路由至 Plan-and-Execute 多步编排引擎',
      totalLatencyMs: 610,
      recalledTables: ['incident_records', 'ops_work_orders'],
      recalledColumns: ['idc_region', 'idc_name', 'severity_level', 'order_status', 'rca_verified'],
      recalledMetrics: ['m-p1', 'm-close'],
      subTasks: [
        {
          step: 1,
          title: `子任务 1：检索真实 ${targetSev} 级故障分布`,
          goal: '从 incident_records 排除演练单后按机房聚合',
          latencyMs: 215,
          subSql: `SELECT idc_region, idc_name, COUNT(*) AS inc_cnt FROM incident_records WHERE severity_level = '${targetSev}' AND is_drill = FALSE AND (${rbacWhere}) GROUP BY idc_region, idc_name;`,
          intermediateColumns: ['大区', '机房', `${targetSev} 故障数`],
          intermediateRows: sub1Rows,
        },
        {
          step: 2,
          title: '子任务 2：关联未闭环运维工单',
          goal: "应用 Schema Linking 对齐 idc_name 并筛选 order_status <> 'CLOSED' OR rca_verified = FALSE",
          latencyMs: 235,
          subSql: `SELECT idc_region, idc_name, COUNT(*) AS unclosed_wo FROM ops_work_orders WHERE (order_status <> 'CLOSED' OR rca_verified = FALSE) AND (${rbacWhere}) GROUP BY idc_region, idc_name;`,
          intermediateColumns: ['大区', '机房', '未闭环工单', '缺 RCA 复盘数'],
          intermediateRows: sub2Rows,
        },
      ],
      finalSql: `SELECT i.idc_region, i.idc_name, COUNT(DISTINCT w.order_id) AS unclosed_orders
FROM incident_records i
JOIN ops_work_orders w ON i.idc_name = w.idc_name
WHERE i.severity_level = '${targetSev}' AND i.is_drill = FALSE
  AND (w.order_status <> 'CLOSED' OR w.rca_verified = FALSE)
  AND (${rbacWhere})
GROUP BY i.idc_region, i.idc_name
ORDER BY unclosed_orders DESC;`,
      chartTitle: `各机房 ${targetSev} 故障关联未闭环工单数（单）`,
      columns: ['大区', '机房名称', '未闭环工单', '关联故障与 RCA 说明', '督办级别'],
      rows,
      summary: `通过 **Schema Linking + Plan-and-Execute** 两步拆解并合并中间结果：在【${role.label}】可见范围内${extraRegionNote}，共命中 ${matchingInc.length} 起 ${targetSev} 故障及 **${matchingWo.length} 单** 未完成闭环工单。`,
    };
  }

  // 3. SIMPLE TASK A: Device Online Rate / Offline Devices
  if (question.includes('在线') || question.includes('设备') || question.includes('离线')) {
    const devices = IDC_DEVICES.filter(
      (d) => !d.in_maintenance && (!effectiveRegion || d.idc_region === effectiveRegion),
    );
    const grouped = new Map<string, { region: RegionName; total: number; online: number }>();
    for (const d of devices) {
      const cur = grouped.get(d.idc_name) ?? { region: d.idc_region, total: 0, online: 0 };
      cur.total += 1;
      cur.online += d.online_status;
      grouped.set(d.idc_name, cur);
    }

    const rows: OpsResultRow[] = Array.from(grouped.entries())
      .map(([idcName, v]) => {
        const rate = Number(((v.online / v.total) * 100).toFixed(1));
        return {
          region: v.region,
          idcName,
          primaryValue: rate,
          unit: '%',
          secondaryText: `在线 ${v.online} / 有效资产 ${v.total} 台（已剔除计划维护设备）`,
          statusTag: rate < 80 ? '需重点排查' : rate < 100 ? '轻度异常' : '100% 健康',
        };
      })
      .sort((a, b) => a.primaryValue - b.primaryValue);

    const lowest = rows[0];
    return {
      question,
      complexity: 'simple',
      routerReason: '单表聚合查询（idc_devices），无需多步拆解，路由至 Direct Text2SQL 快路径',
      totalLatencyMs: 280,
      recalledTables: ['idc_devices'],
      recalledColumns: ['idc_region', 'idc_name', 'online_status', 'in_maintenance'],
      recalledMetrics: ['m-online'],
      subTasks: [],
      finalSql: `SELECT idc_region, idc_name,
  ROUND(SUM(online_status) * 100.0 / COUNT(*), 1) AS online_rate_pct
FROM idc_devices
WHERE in_maintenance = FALSE
  ${effectiveRegion ? `AND idc_region = '${effectiveRegion}'` : ''}
  AND (${rbacWhere})
GROUP BY idc_region, idc_name
ORDER BY online_rate_pct ASC;`,
      chartTitle: '各机房设备在线率排序（%）',
      columns: ['大区', '机房名称', '设备在线率', '统计样本说明', '健康评级'],
      rows,
      summary: `已完成 **单表直连查询** 检索 \`idc_devices\`（自动剔除计划割接维护设备）：在【${role.label}】权限范围内${extraRegionNote}，当前在线率最低机房为 **${
        lowest ? `${lowest.idcName}（${lowest.primaryValue}%）` : '暂无数据'
      }**。`,
    };
  }

  // 4. SIMPLE TASK B: Work Orders Single Table
  if (question.includes('工单')) {
    const wos = OPS_WORK_ORDERS.filter((w) => !effectiveRegion || w.idc_region === effectiveRegion);
    const grouped = new Map<string, { region: RegionName; total: number; openCnt: number }>();
    for (const w of wos) {
      const cur = grouped.get(w.idc_name) ?? { region: w.idc_region, total: 0, openCnt: 0 };
      cur.total += 1;
      if (w.order_status !== 'CLOSED' || !w.rca_verified) cur.openCnt += 1;
      grouped.set(w.idc_name, cur);
    }
    const rows: OpsResultRow[] = Array.from(grouped.entries())
      .map(([idcName, v]) => ({
        region: v.region,
        idcName,
        primaryValue: v.openCnt,
        unit: '单',
        secondaryText: `总工单 ${v.total} 单 · 未闭环 ${v.openCnt} 单`,
        statusTag: v.openCnt > 0 ? '待闭环' : '已清零',
      }))
      .sort((a, b) => b.primaryValue - a.primaryValue);

    return {
      question,
      complexity: 'simple',
      routerReason: '单表工单聚合（ops_work_orders），路由至 Direct Text2SQL 快路径',
      totalLatencyMs: 260,
      recalledTables: ['ops_work_orders'],
      recalledColumns: ['idc_region', 'idc_name', 'order_status', 'rca_verified'],
      recalledMetrics: ['m-close'],
      subTasks: [],
      finalSql: `SELECT idc_region, idc_name, COUNT(*) AS unclosed_orders
FROM ops_work_orders
WHERE (order_status <> 'CLOSED' OR rca_verified = FALSE)
  ${effectiveRegion ? `AND idc_region = '${effectiveRegion}'` : ''}
  AND (${rbacWhere})
GROUP BY idc_region, idc_name
ORDER BY unclosed_orders DESC;`,
      chartTitle: '各机房未闭环运维工单数（单）',
      columns: ['大区', '机房名称', '未闭环工单', '统计说明', '状态'],
      rows,
      summary: `已完成 **单表直连查询** 检索 \`ops_work_orders\`：在【${role.label}】权限范围内${extraRegionNote}，共命中 ${wos.length} 张工单，其中待闭环 **${rows.reduce((s, r) => s + r.primaryValue, 0)} 单**。`,
    };
  }

  // 5. SIMPLE TASK C: Incident Records (dynamically handles P1 / P2 / P3, last_7d / this_month / all, region)
  const sevFilter = severity ?? 'P1';
  const useLast7d = question.includes('上周') || question.includes('7天') || question.includes('近一周');
  const useLastMonth = question.includes('上月');
  const periodLabel = useLast7d ? '近 7 天（上周）' : useLastMonth ? '上月' : '本月累计';

  const incidents = INCIDENT_RECORDS.filter((r) => {
    if (r.is_drill) return false;
    if (r.severity_level !== sevFilter) return false;
    if (effectiveRegion && r.idc_region !== effectiveRegion) return false;
    if (useLast7d) return r.period === 'last_7d';
    if (useLastMonth) return r.period === 'last_month';
    return r.period === 'last_7d' || r.period === 'this_month';
  });

  const grouped = new Map<string, { region: RegionName; count: number; ackSum: number }>();
  for (const r of incidents) {
    const cur = grouped.get(r.idc_name) ?? { region: r.idc_region, count: 0, ackSum: 0 };
    cur.count += 1;
    cur.ackSum += r.ack_seconds;
    grouped.set(r.idc_name, cur);
  }

  const rows: OpsResultRow[] = Array.from(grouped.entries())
    .map(([idcName, v]) => ({
      region: v.region,
      idcName,
      primaryValue: v.count,
      unit: '起',
      secondaryText: `平均响应 ${(v.ackSum / v.count / 60).toFixed(1)} 分钟（已剔除演练单）`,
      statusTag: v.count >= 2 ? '高频关注' : '偶发正常',
    }))
    .sort((a, b) => b.primaryValue - a.primaryValue);

  const totalCount = incidents.length;
  return {
    question,
    complexity: 'simple',
    routerReason: '单表条件聚合查询（incident_records），路由至 Direct Text2SQL 快路径',
    totalLatencyMs: 245,
    recalledTables: ['incident_records'],
    recalledColumns: ['idc_region', 'idc_name', 'severity_level', 'ack_seconds', 'occurred_at'],
    recalledMetrics: ['m-p1'],
    subTasks: [],
    finalSql: `SELECT idc_region, idc_name, COUNT(*) AS incident_count,
  ROUND(AVG(ack_seconds)/60.0, 1) AS avg_ack_min
FROM incident_records
WHERE severity_level = '${sevFilter}'
  AND is_drill = FALSE
  ${useLast7d ? "AND occurred_at >= CURRENT_DATE - INTERVAL '7 days'" : ''}
  ${effectiveRegion ? `AND idc_region = '${effectiveRegion}'` : ''}
  AND (${rbacWhere})
GROUP BY idc_region, idc_name
ORDER BY incident_count DESC;`,
    chartTitle: `${periodLabel}${effectiveRegion ? effectiveRegion : '全网'} ${sevFilter} 级故障分布（起）`,
    columns: ['大区', '机房名称', `${sevFilter} 故障数`, '平均响应说明', '状态'],
    rows,
    summary: `已完成 **单表直连查询** 聚合 \`incident_records\`（${periodLabel} · ${sevFilter} 级）：在【${role.label}】权限范围内${extraRegionNote}，共记录 **${totalCount} 起** 真实故障${
      rows[0] ? `，其中 **${rows[0].idcName}** 最高（${rows[0].primaryValue} 起）` : ''
    }。`,
  };
}
