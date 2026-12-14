export type EducationLevel = '硕士' | '本科' | '大专';

export type DimensionStatus = 'matched' | 'mismatch' | 'missing_evidence' | 'conflict';

export type CandidateBadge =
  | '强推荐'
  | '重点复核'
  | '证据不足(null)'
  | '材料冲突(null)'
  | '硬性不匹配';

export interface DimensionDef {
  id: string;
  name: string;
  defaultWeight: number;
  description: string;
  promptSource: string;
}

export interface JobDescription {
  id: string;
  title: string;
  department: string;
  city: string;
  salaryRange: string;
  minEducation: EducationLevel;
  minYears: number;
  requiredSkills: string[];
  queryPlanSummary: {
    hardConditions: string[];
    semanticQuery: string;
    sqlTemplate: string;
  };
  dimensions: DimensionDef[];
  hitlScenario: {
    checkpointId: string;
    threadId: string;
    triggerNode: string;
    question: string;
    contextSnippet: string;
    options: {
      id: string;
      label: string;
      description: string;
      ruleImpact: string;
      affectedCandidateId: string;
      newScore: number;
      newBadge: CandidateBadge;
    }[];
  };
}

export interface EvidenceRef {
  chunkId: string;
  page: number;
  quote: string;
  matchType: 'exact_continuous' | 'conflict_detected' | 'insufficient';
  confidence: number;
}

export interface DimensionEval {
  dimensionId: string;
  status: DimensionStatus;
  score: number | null; // 缺失与冲突严格记 null，而非 0 分
  confidence: number;
  summary: string;
  proEvidence: string[];
  riskNote?: string;
  evidenceRefs: EvidenceRef[];
  subagentLatencyMs: number;
  fallbackTriggered?: boolean;
}

export interface ResumeChunk {
  chunkId: string;
  page: number;
  section: string;
  bbox: [number, number, number, number];
  text: string;
  highlightType: 'positive' | 'conflict' | 'neutral';
}

export interface ResumeDocument {
  docId: string;
  docVersion: string;
  sha256: string;
  minioKey: string;
  parsedBy: string;
  totalPages: number;
  pages: {
    pageNumber: number;
    chunks: ResumeChunk[];
  }[];
}

export interface CandidateProfile {
  id: string;
  name: string;
  title: string;
  city: string;
  education: EducationLevel;
  school: string;
  years: number;
  skills: string[];
  retrieval: {
    sqlPrefilterPass: boolean;
    denseScore: number;
    bm25Score: number;
    rrfScore: number;
    rerankScore: number;
  };
  byJd: Record<
    string,
    {
      badge: CandidateBadge;
      overallConfidence: number;
      recommendation: string;
      riskItems: string[];
      dimensions: DimensionEval[];
    }
  >;
  resumeDoc: ResumeDocument;
}

export interface TraceSubagentBranch {
  id: string;
  candidateName: string;
  dimensionName: string;
  status: 'completed' | 'degraded_isolated';
  latencyMs: number;
  note: string;
}

export interface LangGraphTraceStep {
  id: string;
  nodeName: string;
  title: string;
  durationMs: number;
  status: 'done' | 'isolated_warning';
  summary: string;
  details: string[];
  branches?: TraceSubagentBranch[];
}

export interface McpAuditLog {
  id: string;
  timestamp: string;
  toolName: string;
  transport: 'MCP Streamable HTTP';
  scope: string;
  httpStatus: 200 | 404;
  latencyMs: number;
  tokenIdentityOnly: boolean;
  rawTextRedacted: boolean;
  circuitState: 'CLOSED' | 'HALF_OPEN';
  retryCount: number;
  note: string;
}

export const JOB_DESCRIPTIONS: JobDescription[] = [
  {
    id: 'jd-agent-backend',
    title: '高级 AI Agent 后端工程师（北京 · 25-40K）',
    department: '智能平台研发部',
    city: '北京',
    salaryRange: '25-40K · 15薪',
    minEducation: '本科',
    minYears: 2,
    requiredSkills: ['Python', 'LangGraph', 'RAG'],
    queryPlanSummary: {
      hardConditions: ['city = "北京"', 'education >= "本科"', 'years >= 2', 'skills CONTAINS ALL ["Python", "LangGraph", "RAG"]'],
      semanticQuery: '负责多智能体状态机编排、混合检索召回精排、可信证据溯源与企业级评测闭环',
      sqlTemplate:
        'SELECT candidate_id, doc_version FROM candidates WHERE city = :city AND edu_rank >= :edu_rank AND years >= :min_years AND skills @> :req_skills LIMIT 120;',
    },
    dimensions: [
      {
        id: 'dim-orchestration',
        name: 'Agent 编排与工程化',
        defaultWeight: 35,
        description: 'LangGraph 状态机、并行 Subagent、Checkpoint 恢复、MCP 工具收敛与熔断降级',
        promptSource: 'JD 第 1-2 条职责动态抽取',
      },
      {
        id: 'dim-rag',
        name: 'RAG 与检索引擎',
        defaultWeight: 30,
        description: 'SQL 预筛、稠密+BM25 双路召回、RRF 融合、Cross-Encoder 精排与文档溯源',
        promptSource: 'JD 第 3 条职责动态抽取',
      },
      {
        id: 'dim-storage',
        name: '后端架构与存储',
        defaultWeight: 20,
        description: 'FastAPI 异步编排、PostgreSQL/MinIO/Redis/Milvus 职责分离与幂等重试',
        promptSource: 'JD 技术栈要求动态抽取',
      },
      {
        id: 'dim-eval',
        name: '评测与业务交付',
        defaultWeight: 15,
        description: 'Golden Dataset 构建、分层指标评测、线上面向业务的真实提效数据',
        promptSource: 'JD 加分项动态抽取',
      },
    ],
    hitlScenario: {
      checkpointId: 'ckpt_8842_jd_agent_03',
      threadId: 'thread_eval_20261214_a1',
      triggerNode: 'clarify_ambiguous_requirement',
      question: 'JD 中未明确「2 年以上经验」是否包含高含金量深度实习/工程试点经历，是否放宽候选人「陈思瑶」的硬性年限判定？',
      contextSnippet: '候选人陈思瑶（2026 届硕士）累计大模型实习与试点项目 1.8 年，在 LangGraph 与 RAG 精排维度得分 91，但硬性年限差 0.2 年。',
      options: [
        {
          id: 'opt-flexible',
          label: '放宽口径：深度 AI 工程实习按 1:1 折算年限（推荐）',
          description: '保留陈思瑶进入综合排序，并仅重跑其「硬性条件核验」子分支（Checkpoint 局部恢复）。',
          ruleImpact: '已更新 thread_eval_20261214_a1 状态：实习经验计入有效年限，复用已有维度评分缓存。',
          affectedCandidateId: 'cand-chensiyao',
          newScore: 89,
          newBadge: '重点复核',
        },
        {
          id: 'opt-strict',
          label: '严格口径：仅计算全职社招年限（≥ 2.0 年）',
          description: '维持硬性条件不匹配状态，将陈思瑶移入备用人才池，不触发重算。',
          ruleImpact: '已锁定严格筛选策略：陈思瑶保持「硬性不匹配」，其余候选人排序不变。',
          affectedCandidateId: 'cand-chensiyao',
          newScore: 62,
          newBadge: '硬性不匹配',
        },
      ],
    },
  },
  {
    id: 'jd-java-dist',
    title: 'Java / 分布式系统高级工程师（北京 · 22-35K）',
    department: '核心交易架构部',
    city: '北京',
    salaryRange: '22-35K · 14薪',
    minEducation: '本科',
    minYears: 3,
    requiredSkills: ['Java', 'SpringBoot', 'MySQL'],
    queryPlanSummary: {
      hardConditions: ['city = "北京"', 'education >= "本科"', 'years >= 3', 'skills CONTAINS ALL ["Java", "SpringBoot", "MySQL"]'],
      semanticQuery: '具备高并发微服务治理、MySQL MVCC/索引调优、Redis 多级缓存与分布式锁实战经验',
      sqlTemplate:
        'SELECT candidate_id, doc_version FROM candidates WHERE city = :city AND edu_rank >= :edu_rank AND years >= :min_years AND skills @> :req_skills LIMIT 120;',
    },
    dimensions: [
      {
        id: 'dim-java',
        name: 'Java 与 Spring 生态',
        defaultWeight: 30,
        description: 'JVM、并发多线程、SpringBoot 3 / MyBatis-Plus 及设计模式落地',
        promptSource: 'JD 第 1 条核心要求动态抽取',
      },
      {
        id: 'dim-mysql',
        name: 'MySQL 与高并发调优',
        defaultWeight: 30,
        description: 'MVCC 事务隔离、Explain 执行计划优化、复杂多表联合索引调优',
        promptSource: 'JD 第 2 条核心要求动态抽取',
      },
      {
        id: 'dim-cache',
        name: '缓存与消息中间件',
        defaultWeight: 25,
        description: 'Redis + Caffeine 多级缓存一致性、Redisson 分布式锁与限流',
        promptSource: 'JD 第 3 条核心要求动态抽取',
      },
      {
        id: 'dim-delivery',
        name: '工程规范与交付',
        defaultWeight: 15,
        description: '容器化部署、接口契约规范、线上故障排查与压测验收',
        promptSource: 'JD 工程素养动态抽取',
      },
    ],
    hitlScenario: {
      checkpointId: 'ckpt_9105_jd_java_02',
      threadId: 'thread_eval_20261214_j2',
      triggerNode: 'clarify_stack_migration',
      question: 'JD 要求 3 年 Java 经验，候选人「林致远」近 1.5 年主攻 Python Agent，前 2 年为 Java 后端，是否视作连续有效经验？',
      contextSnippet: '林致远具备 2 年 SpringBoot + MySQL 实战与 1.5 年 Python 高并发异步服务经验，总计 3.5 年。',
      options: [
        {
          id: 'opt-cross-stack',
          label: '认可跨栈连续性：合并计算后端年限',
          description: '认可分布式/高并发后端经验迁移价值，局部重算林致远的「工程规范与交付」分支。',
          ruleImpact: 'Checkpoint 局部恢复完成：林致远评分提升并进入重点推荐序列。',
          affectedCandidateId: 'cand-linzhiyuan',
          newScore: 86,
          newBadge: '重点复核',
        },
        {
          id: 'opt-pure-java',
          label: '仅采信纯 Java 项目年限',
          description: '保持保守评分策略，优先纯 Java 背景候选人「赵明轩」。',
          ruleImpact: 'Checkpoint 策略已确认：优先纯 Java 高并发候选人排序。',
          affectedCandidateId: 'cand-linzhiyuan',
          newScore: 71,
          newBadge: '重点复核',
        },
      ],
    },
  },
];

export const CANDIDATES: CandidateProfile[] = [
  {
    id: 'cand-linzhiyuan',
    name: '林致远',
    title: '高级 AI Agent 后端工程师',
    city: '北京',
    education: '硕士',
    school: '北京邮电大学 · 计算机技术',
    years: 3.5,
    skills: ['Python', 'FastAPI', 'LangGraph', 'RAG', 'PostgreSQL', 'Milvus', 'Redis', 'MinIO', 'MCP', 'Java', 'SpringBoot', 'MySQL'],
    retrieval: {
      sqlPrefilterPass: true,
      denseScore: 0.91,
      bm25Score: 0.87,
      rrfScore: 0.93,
      rerankScore: 0.96,
    },
    byJd: {
      'jd-agent-backend': {
        badge: '强推荐',
        overallConfidence: 0.95,
        recommendation:
          '候选人在 LangGraph 多智能体编排、复合检索与可信证据闭环上具有完整的生产落地经验，PostgreSQL/MinIO/Redis/Milvus 职责分离架构清晰，且有 320 条 Golden Dataset 分层评测实证，高度契合本岗位。',
        riskItems: ['前 2 年偏重 Java 传统后端，需确认近期对 Python 生态高并发调优的深度'],
        dimensions: [
          {
            dimensionId: 'dim-orchestration',
            status: 'matched',
            score: 95,
            confidence: 0.96,
            summary: '主导 LangGraph 决策主图设计，实现业务 State 与只读 Runtime Context 隔离、并行 Subagent 派发及 MCP 工具权限收敛。',
            proEvidence: ['Checkpoint + interrupt 支持局部重跑与单分支隔离降级', 'MCP 工具超时/熔断/审计脱敏完整落地'],
            evidenceRefs: [
              {
                chunkId: 'lz_c2',
                page: 1,
                quote: '基于 LangGraph 构建决策主图：业务 State 与只读 Runtime Context 隔离；按 JD 动态生成评估维度，候选人 × 维度并行派发 Subagent，interrupt + Checkpoint 支持局部重跑。',
                matchType: 'exact_continuous',
                confidence: 0.98,
              },
              {
                chunkId: 'lz_c4',
                page: 2,
                quote: '经 MCP Streamable HTTP 提供只读 Tools/Resources；身份只取自 Token，越权统一返回 404，审计不落原文。',
                matchType: 'exact_continuous',
                confidence: 0.95,
              },
            ],
            subagentLatencyMs: 420,
          },
          {
            dimensionId: 'dim-rag',
            status: 'matched',
            score: 94,
            confidence: 0.94,
            summary: '设计 Pydantic Query Plan 复合检索架构，打通 SQL 预筛、稠密+BM25 双路召回、RRF 融合与 Cross-Encoder 精排，并实现原文坐标级溯源。',
            proEvidence: ['字段白名单 + SQLAlchemy 参数化防注入', '引用访问二次鉴权与事实去重'],
            evidenceRefs: [
              {
                chunkId: 'lz_c1',
                page: 1,
                quote: 'Pydantic Query Plan 拆分硬性条件与描述性要求，SQL 参数化预筛后进行稠密向量与 BM25 双路召回、RRF 融合与 Cross-Encoder 精排；空集直接终止，模型不接触 SQL。',
                matchType: 'exact_continuous',
                confidence: 0.97,
              },
            ],
            subagentLatencyMs: 390,
          },
          {
            dimensionId: 'dim-storage',
            status: 'matched',
            score: 91,
            confidence: 0.93,
            summary: '落地四存储职责分离：PostgreSQL 存事实与版本、MinIO 存 PDF 原件、Redis 调度异步任务、Milvus 专司召回，支持三段幂等重跑。',
            proEvidence: ['删除材料时级联清理向量避免脏召回', 'MinIO + MinerU 异步解析入库'],
            evidenceRefs: [
              {
                chunkId: 'lz_c3',
                page: 1,
                quote: 'PostgreSQL 存事实与版本，MinIO 存原件与产物，Redis 调度任务，Milvus 只承担召回。三段均可幂等重跑，删除材料时级联清理向量。',
                matchType: 'exact_continuous',
                confidence: 0.96,
              },
            ],
            subagentLatencyMs: 350,
          },
          {
            dimensionId: 'dim-eval',
            status: 'matched',
            score: 92,
            confidence: 0.94,
            summary: '落地 320 条 Golden Dataset 分层评测飞轮，Top-10 召回率 92.6%、条件抽取 94.2%、引用支持率 96.3%。',
            proEvidence: ['HR 初筛耗时从 4-6 小时降至 30 分钟以内', '覆盖 4 个岗位序列、1,200 余份简历'],
            evidenceRefs: [
              {
                chunkId: 'lz_c5',
                page: 2,
                quote: '在 320 条 Golden Dataset 上，候选人 Top-10 召回率达 92.6%，条件抽取准确率 94.2%，推荐结论引用支持率 96.3%，权限越权测试通过率 100%。',
                matchType: 'exact_continuous',
                confidence: 0.97,
              },
            ],
            subagentLatencyMs: 410,
          },
        ],
      },
      'jd-java-dist': {
        badge: '重点复核',
        overallConfidence: 0.85,
        recommendation: '具备 2 年 Java/SpringBoot + MySQL 经验与 1.5 年 Python 高并发系统经验，工程抽象能力突出。',
        riskItems: ['近 1.5 年主要使用 Python，建议面试重点考察近期 Java/JVM 实战深度'],
        dimensions: [
          {
            dimensionId: 'dim-java',
            status: 'matched',
            score: 82,
            confidence: 0.86,
            summary: '早年主导 SpringBoot 订单与工单微服务开发，熟悉策略/工厂模式与线程池调优。',
            proEvidence: ['SpringBoot 3 + MyBatis-Plus 落地经验'],
            evidenceRefs: [
              {
                chunkId: 'lz_c6',
                page: 2,
                quote: '2023.04 - 2025.02 于某云服务公司任 Java 后端工程师，负责核心工单网关与分布式任务调度模块，基于 SpringBoot + MyBatis-Plus 构建高可用服务。',
                matchType: 'exact_continuous',
                confidence: 0.91,
              },
            ],
            subagentLatencyMs: 360,
          },
          {
            dimensionId: 'dim-mysql',
            status: 'matched',
            score: 80,
            confidence: 0.84,
            summary: '熟悉 MySQL 联合索引设计与 Explain 调优，具备百万级工单表慢查询治理记录。',
            proEvidence: ['慢查询 P99 从 620ms 降至 45ms'],
            evidenceRefs: [
              {
                chunkId: 'lz_c6',
                page: 2,
                quote: '通过联合索引重构与覆盖索引优化复杂工单联查，核心查询 P99 由 620ms 降至 45ms。',
                matchType: 'exact_continuous',
                confidence: 0.89,
              },
            ],
            subagentLatencyMs: 340,
          },
          {
            dimensionId: 'dim-cache',
            status: 'matched',
            score: 85,
            confidence: 0.87,
            summary: '具备 Redis 缓存与 Redisson 分布式锁、幂等防重设计实战。',
            proEvidence: ['多段异步任务幂等锁实现'],
            evidenceRefs: [
              {
                chunkId: 'lz_c3',
                page: 1,
                quote: 'PostgreSQL 存事实与版本，MinIO 存原件与产物，Redis 调度任务，Milvus 只承担召回。三段均可幂等重跑。',
                matchType: 'exact_continuous',
                confidence: 0.9,
              },
            ],
            subagentLatencyMs: 310,
          },
          {
            dimensionId: 'dim-delivery',
            status: 'matched',
            score: 88,
            confidence: 0.9,
            summary: '工程规范、可观测性与评测体系意识非常强。',
            proEvidence: ['Docker Compose 一键编排与分层压测'],
            evidenceRefs: [
              {
                chunkId: 'lz_c5',
                page: 2,
                quote: '在 320 条 Golden Dataset 上，候选人 Top-10 召回率达 92.6%，权限越权测试通过率 100%。',
                matchType: 'exact_continuous',
                confidence: 0.92,
              },
            ],
            subagentLatencyMs: 330,
          },
        ],
      },
    },
    resumeDoc: {
      docId: 'doc_linzhiyuan_2026',
      docVersion: 'v3.2-20261201',
      sha256: '8f4b92c1e0a7...4d29',
      minioKey: 's3://talent-resumes/2026/12/linzhiyuan_v3.2.pdf',
      parsedBy: 'MinerU 1.3.2 (OCR + Layout Tree)',
      totalPages: 2,
      pages: [
        {
          pageNumber: 1,
          chunks: [
            {
              chunkId: 'lz_c1',
              page: 1,
              section: '项目经历一 · 企业级智能招聘决策引擎',
              bbox: [48, 132, 540, 214],
              highlightType: 'positive',
              text: '• 复合检索引擎设计：使用 Pydantic Query Plan 拆分硬性条件与描述性要求，SQL 参数化预筛后进行稠密向量与 BM25 双路召回、RRF 融合与 Cross-Encoder 精排；空集直接终止，模型不接触 SQL。',
            },
            {
              chunkId: 'lz_c2',
              page: 1,
              section: '项目经历一 · 多智能体状态机与溯源',
              bbox: [48, 224, 540, 310],
              highlightType: 'positive',
              text: '• 基于 LangGraph 构建决策主图：业务 State 与只读 Runtime Context 隔离；按 JD 动态生成评估维度，候选人 × 维度并行派发 Subagent，interrupt + Checkpoint 支持局部重跑与单分支超时降级隔离。',
            },
            {
              chunkId: 'lz_c3',
              page: 1,
              section: '项目经历一 · 存储职责分离',
              bbox: [48, 320, 540, 395],
              highlightType: 'positive',
              text: '• 架构与数据流：PostgreSQL 存事实与版本，MinIO 存原件与产物，Redis 调度任务，Milvus 只承担召回。三段均可幂等重跑，删除材料时级联清理向量，杜绝跨版本幽灵引用。',
            },
          ],
        },
        {
          pageNumber: 2,
          chunks: [
            {
              chunkId: 'lz_c4',
              page: 2,
              section: '项目经历一 · MCP 工具协议与安全审计',
              bbox: [48, 86, 540, 158],
              highlightType: 'positive',
              text: '• 将岗位、候选人、档案查询收敛为只读工具，经 MCP Streamable HTTP 提供只读 Tools/Resources；身份只取自 Token，越权统一返回 404，审计不落原文与候选人隐私。',
            },
            {
              chunkId: 'lz_c5',
              page: 2,
              section: '项目成果 · 评测与业务指标',
              bbox: [48, 168, 540, 246],
              highlightType: 'positive',
              text: '• 业务收益与评测：服务 16 名 HR 与用人经理，处理 1,200 余份简历，初筛从 4-6 小时降至 30 分钟以内；在 320 条 Golden Dataset 上，候选人 Top-10 召回率达 92.6%，条件抽取准确率 94.2%，推荐结论引用支持率 96.3%，权限越权测试通过率 100%。',
            },
            {
              chunkId: 'lz_c6',
              page: 2,
              section: '工作经历 · Java 后端开发阶段',
              bbox: [48, 260, 540, 345],
              highlightType: 'neutral',
              text: '• 2023.04 - 2025.02 于某云服务公司任 Java 后端工程师，负责核心工单网关与分布式任务调度模块，基于 SpringBoot + MyBatis-Plus 构建高可用服务；通过联合索引重构与覆盖索引优化复杂工单联查，核心查询 P99 由 620ms 降至 45ms。',
            },
          ],
        },
      ],
    },
  },
  {
    id: 'cand-zhoumingzhe',
    name: '周明哲',
    title: 'AI 应用与数据平台工程师',
    city: '北京',
    education: '本科',
    school: '北京工业大学 · 软件工程',
    years: 3.0,
    skills: ['Python', 'FastAPI', 'LangGraph', 'RAG', 'PostgreSQL', 'Docker', 'Milvus'],
    retrieval: {
      sqlPrefilterPass: true,
      denseScore: 0.86,
      bm25Score: 0.81,
      rrfScore: 0.88,
      rerankScore: 0.89,
    },
    byJd: {
      'jd-agent-backend': {
        badge: '证据不足(null)',
        overallConfidence: 0.78,
        recommendation:
          '候选人在 Text2SQL（Schema Linking）与 RAG 指标库方面有扎实的业务落地，但简历中未提供「评测与业务交付」中的分层评测数据集与自动化回归证据，该维度严格记为 null（证据不足）而非 0 分，建议面试时定向追问。',
        riskItems: ['「评测与业务交付」维度缺少可验证定量证据（按可信证据协议记 null，不直接拉低其余维度分）'],
        dimensions: [
          {
            dimensionId: 'dim-orchestration',
            status: 'matched',
            score: 86,
            confidence: 0.88,
            summary: '落地 Plan-and-Execute 多步任务拆解架构与 SSE 流式输出，具备角色行级权限隔离。',
            proEvidence: ['结构化中间结果传递，保障执行路径可追踪', 'SSE 流式响应缩短首字延时'],
            evidenceRefs: [
              {
                chunkId: 'zm_c1',
                page: 1,
                quote: '实现 Plan-and-Execute 架构，通过 Prompt 约束对复杂运维问题拆解并多步执行，结合角色行级数据过滤机制隔离机房数据。',
                matchType: 'exact_continuous',
                confidence: 0.92,
              },
            ],
            subagentLatencyMs: 375,
          },
          {
            dimensionId: 'dim-rag',
            status: 'matched',
            score: 88,
            confidence: 0.9,
            summary: '构建指标知识库 RAG + Schema Linking，向量与关键词混合召回解决多表字段错配，准确率由 54% 提升至 78%。',
            proEvidence: ['Schema Linking 显著降低多表 JOIN 字段误配', '50 条自建问数样本 SQL 可执行率 92%'],
            evidenceRefs: [
              {
                chunkId: 'zm_c2',
                page: 1,
                quote: '引入 Schema Linking 与指标知识库 RAG，采用向量检索 + 关键词混合召回，多表关联问题准确率由 54% 提升至 78%。',
                matchType: 'exact_continuous',
                confidence: 0.94,
              },
            ],
            subagentLatencyMs: 395,
          },
          {
            dimensionId: 'dim-storage',
            status: 'matched',
            score: 82,
            confidence: 0.85,
            summary: '熟悉 FastAPI + PostgreSQL + Docker Compose 一键容器化交付，缺少大规模对象存储/向量级联生命周期描述。',
            proEvidence: ['Docker Compose 环境搭建从手工缩短至一键启动'],
            evidenceRefs: [
              {
                chunkId: 'zm_c3',
                page: 1,
                quote: '基于 Python + FastAPI 搭建后端异步服务，使用 PostgreSQL 存储业务与指标元数据，并通过 Docker Compose 完成服务容器化一键部署。',
                matchType: 'exact_continuous',
                confidence: 0.89,
              },
            ],
            subagentLatencyMs: 340,
          },
          {
            dimensionId: 'dim-eval',
            status: 'missing_evidence',
            score: null, // 证据不足严格记 null，不直接判 0 分
            confidence: 0.62,
            summary: '简历仅提及 50 条自建问数样本，未提及分层评测、LLM-as-Judge 质量闭环或线上反馈回流机制，依据可信证据协议记为「证据不足（null）」。',
            proEvidence: [],
            riskNote: '证据不足（Missing Evidence）：保留为 null，待一面核实线上回归体系与压测基线。',
            evidenceRefs: [
              {
                chunkId: 'zm_c4',
                page: 2,
                quote: '自建 50 条问答评测样本，覆盖单表查询、多表关联、时间聚合等类型，SQL 可执行率 92%、结果准确率 82%。',
                matchType: 'insufficient',
                confidence: 0.64,
              },
            ],
            subagentLatencyMs: 510,
            fallbackTriggered: true,
          },
        ],
      },
      'jd-java-dist': {
        badge: '硬性不匹配',
        overallConfidence: 0.92,
        recommendation: '候选人主技术栈为 Python，未满足 Java / SpringBoot 硬性要求。',
        riskItems: ['技能清单缺少 Java 与 SpringBoot'],
        dimensions: [
          {
            dimensionId: 'dim-java',
            status: 'mismatch',
            score: 25,
            confidence: 0.95,
            summary: '简历中无 Java 与 Spring 生态项目经历。',
            proEvidence: [],
            evidenceRefs: [],
            subagentLatencyMs: 180,
          },
          {
            dimensionId: 'dim-mysql',
            status: 'matched',
            score: 76,
            confidence: 0.8,
            summary: '熟悉 PostgreSQL SQL 优化与多表关联建模。',
            proEvidence: ['Schema Linking 与复杂 SQL 生成'],
            evidenceRefs: [
              {
                chunkId: 'zm_c2',
                page: 1,
                quote: '引入 Schema Linking 与指标知识库 RAG，多表关联问题准确率由 54% 提升至 78%。',
                matchType: 'exact_continuous',
                confidence: 0.82,
              },
            ],
            subagentLatencyMs: 220,
          },
          {
            dimensionId: 'dim-cache',
            status: 'missing_evidence',
            score: null,
            confidence: 0.5,
            summary: '未检索到 Redis 多级缓存与分布式锁经验描述。',
            proEvidence: [],
            evidenceRefs: [],
            subagentLatencyMs: 210,
          },
          {
            dimensionId: 'dim-delivery',
            status: 'matched',
            score: 84,
            confidence: 0.85,
            summary: '具备完整 Docker Compose 部署交付经验。',
            proEvidence: ['容器化一键部署'],
            evidenceRefs: [
              {
                chunkId: 'zm_c3',
                page: 1,
                quote: '通过 Docker Compose 完成服务容器化一键部署。',
                matchType: 'exact_continuous',
                confidence: 0.88,
              },
            ],
            subagentLatencyMs: 240,
          },
        ],
      },
    },
    resumeDoc: {
      docId: 'doc_zhoumingzhe_2026',
      docVersion: 'v2.1-20261118',
      sha256: '3c19d4a2b711...9e02',
      minioKey: 's3://talent-resumes/2026/11/zhoumingzhe_v2.1.pdf',
      parsedBy: 'MinerU 1.3.2 (OCR + Layout Tree)',
      totalPages: 2,
      pages: [
        {
          pageNumber: 1,
          chunks: [
            {
              chunkId: 'zm_c1',
              page: 1,
              section: '项目经历 · OpsQuery 运维数问平台',
              bbox: [48, 125, 540, 200],
              highlightType: 'positive',
              text: '• Agent 任务规划与执行：实现 Plan-and-Execute 架构，通过 Prompt 约束对复杂运维问题拆解并多步执行，结合角色行级数据过滤机制隔离机房数据，保证执行路径可追踪。',
            },
            {
              chunkId: 'zm_c2',
              page: 1,
              section: '项目经历 · Text2SQL 与指标知识库',
              bbox: [48, 210, 540, 290],
              highlightType: 'positive',
              text: '• 引入 Schema Linking 与指标知识库 RAG，将表结构注释化入库，采用向量检索 + 关键词混合召回辅助模型理解业务口径，多表关联问题准确率由 54% 提升至 78%。',
            },
            {
              chunkId: 'zm_c3',
              page: 1,
              section: '项目经历 · 后端工程与交付',
              bbox: [48, 300, 540, 365],
              highlightType: 'neutral',
              text: '• 基于 Python + FastAPI 搭建后端异步服务，使用 PostgreSQL 存储业务与指标元数据，并通过 Docker Compose 完成服务容器化一键部署。',
            },
          ],
        },
        {
          pageNumber: 2,
          chunks: [
            {
              chunkId: 'zm_c4',
              page: 2,
              section: '项目成果 · 问数样本测试',
              bbox: [48, 95, 540, 165],
              highlightType: 'neutral',
              text: '• 自建 50 条问答评测样本，覆盖单表查询、多表关联、时间聚合等类型，SQL 可执行率 92%、结果准确率 82%。',
            },
          ],
        },
      ],
    },
  },
  {
    id: 'cand-lujiahao',
    name: '陆嘉豪',
    title: 'AI Agent & RAG 系统工程师',
    city: '北京',
    education: '本科',
    school: '北京交通大学 · 信息安全',
    years: 2.5,
    skills: ['Python', 'FastAPI', 'LangGraph', 'RAG', 'Milvus', 'Redis'],
    retrieval: {
      sqlPrefilterPass: true,
      denseScore: 0.84,
      bm25Score: 0.79,
      rrfScore: 0.85,
      rerankScore: 0.84,
    },
    byJd: {
      'jd-agent-backend': {
        badge: '材料冲突(null)',
        overallConfidence: 0.69,
        recommendation:
          '候选人具备智能客服双路路由与三级记忆实操经验，但程序二次核验发现简历顶部自述「5 年后端与 AI 经验」与工作时间线总计（2.5 年）存在明显材料冲突，系统已自动将该核验点标为「材料冲突（null）」，需 HR 人工核对社保/在职证明。',
        riskItems: ['工作年限材料冲突：简历首行标注 5 年经验，实际两段工作时间累计仅 2.5 年（记 null 并触发人工核查标红）'],
        dimensions: [
          {
            dimensionId: 'dim-orchestration',
            status: 'matched',
            score: 85,
            confidence: 0.88,
            summary: '使用 LangGraph StateGraph 统一规则客服与 RAG 问答双链路，并实现三级记忆增量摘要控制上下文窗口。',
            proEvidence: ['12 条消息增量摘要触发机制', '条件边动态路由 + 单节点异常降级'],
            evidenceRefs: [
              {
                chunkId: 'lj_c2',
                page: 1,
                quote: '使用 StateGraph 定义意图识别、路由决策、对话响应、RAG 处理四类节点，通过 conditional_edges 分流至双链路，每 12 条消息触发增量摘要合并。',
                matchType: 'exact_continuous',
                confidence: 0.91,
              },
            ],
            subagentLatencyMs: 365,
          },
          {
            dimensionId: 'dim-rag',
            status: 'matched',
            score: 87,
            confidence: 0.9,
            summary: '实现查询改写 + 余弦召回 Top-10 + LLM 批量打分精排 Top-4，返回原文片段与页码溯源卡。',
            proEvidence: ['MD5 标识实现同文档索引复用', '结构化 evidence 降低幻觉'],
            evidenceRefs: [
              {
                chunkId: 'lj_c3',
                page: 1,
                quote: '查询改写后经 Chroma/Milvus 召回 Top-10，由 LLM 批量打分精排取 Top-4，同时返回原文片段、页码与双阶段检索分数的结构化 evidence。',
                matchType: 'exact_continuous',
                confidence: 0.93,
              },
            ],
            subagentLatencyMs: 380,
          },
          {
            dimensionId: 'dim-storage',
            status: 'conflict',
            score: null, // 材料冲突严格记 null
            confidence: 0.45,
            summary: '在核验工作背景与系统工程承压年限时，发现简历头部宣称「5 年企业级高并发架构经验」，但履历明细起止时间相加仅 2.5 年，触发「材料冲突（null）」保护。',
            proEvidence: [],
            riskNote: '材料冲突（Conflict）：首行工作年限「5 年」与时间线「2024.06 - 2026.12（2.5 年）」不一致，已隔离评分。',
            evidenceRefs: [
              {
                chunkId: 'lj_c1',
                page: 1,
                quote: '基本信息：陆嘉豪 | 5 年后端与 AI 系统架构经验 | 本科 · 北京交通大学',
                matchType: 'conflict_detected',
                confidence: 0.99,
              },
              {
                chunkId: 'lj_c4',
                page: 2,
                quote: '工作履历：2024.06 - 2025.09 智云科技 AI 工程师（1.3 年）；2025.10 - 2026.12 某电商平台开发工程师（1.2 年）。',
                matchType: 'conflict_detected',
                confidence: 0.99,
              },
            ],
            subagentLatencyMs: 440,
          },
          {
            dimensionId: 'dim-eval',
            status: 'matched',
            score: 79,
            confidence: 0.82,
            summary: '给出单轮问答端到端延迟 1.3-2.1 秒线上观测数据，具备基础性能调优意识。',
            proEvidence: ['单轮端到端延迟 1.3-2.1s'],
            evidenceRefs: [
              {
                chunkId: 'lj_c3',
                page: 1,
                quote: '打通 PDF 解析索引与 LangGraph 全编排，单轮问答端到端延迟稳定在 1.3-2.1 秒。',
                matchType: 'exact_continuous',
                confidence: 0.86,
              },
            ],
            subagentLatencyMs: 320,
          },
        ],
      },
      'jd-java-dist': {
        badge: '硬性不匹配',
        overallConfidence: 0.9,
        recommendation: '未满足 Java / SpringBoot 3 年要求，且存在工作年限表述冲突。',
        riskItems: ['缺乏 Java 经验', '简历年限存在冲突'],
        dimensions: [
          { dimensionId: 'dim-java', status: 'mismatch', score: 20, confidence: 0.95, summary: '无 Java 核心经验。', proEvidence: [], evidenceRefs: [], subagentLatencyMs: 190 },
          { dimensionId: 'dim-mysql', status: 'missing_evidence', score: null, confidence: 0.5, summary: '未提及 MySQL 调优细节。', proEvidence: [], evidenceRefs: [], subagentLatencyMs: 190 },
          { dimensionId: 'dim-cache', status: 'matched', score: 70, confidence: 0.75, summary: '有 Redis 会话缓存实践。', proEvidence: ['Redis 会话存储'], evidenceRefs: [], subagentLatencyMs: 210 },
          { dimensionId: 'dim-delivery', status: 'conflict', score: null, confidence: 0.45, summary: '工作年限表述冲突。', proEvidence: [], evidenceRefs: [{ chunkId: 'lj_c1', page: 1, quote: '5 年后端与 AI 系统架构经验', matchType: 'conflict_detected', confidence: 0.99 }], subagentLatencyMs: 230 },
        ],
      },
    },
    resumeDoc: {
      docId: 'doc_lujiahao_2026',
      docVersion: 'v1.4-20261204',
      sha256: '7a02e8c91d4f...11b8',
      minioKey: 's3://talent-resumes/2026/12/lujiahao_v1.4.pdf',
      parsedBy: 'MinerU 1.3.2 (OCR + Layout Tree)',
      totalPages: 2,
      pages: [
        {
          pageNumber: 1,
          chunks: [
            {
              chunkId: 'lj_c1',
              page: 1,
              section: '个人概览（冲突点标注）',
              bbox: [48, 52, 540, 102],
              highlightType: 'conflict',
              text: '基本信息：陆嘉豪 | 5 年后端与 AI 系统架构经验 | 本科 · 北京交通大学 · 信息安全',
            },
            {
              chunkId: 'lj_c2',
              page: 1,
              section: '项目经历 · 智能客服与知识文档平台',
              bbox: [48, 128, 540, 215],
              highlightType: 'positive',
              text: '• 基于 LangGraph 构建请求处理主图：使用 StateGraph 定义意图识别、路由决策、对话响应、RAG 处理四类节点，通过 conditional_edges 分流至双链路，每 12 条消息触发增量摘要合并。',
            },
            {
              chunkId: 'lj_c3',
              page: 1,
              section: '项目经历 · 检索溯源与性能优化',
              bbox: [48, 225, 540, 305],
              highlightType: 'positive',
              text: '• 查询改写后经 Chroma/Milvus 召回 Top-10，由 LLM 批量打分精排取 Top-4，同时返回原文片段、页码与双阶段检索分数的结构化 evidence；打通 PDF 解析索引与 LangGraph 全编排，单轮问答端到端延迟稳定在 1.3-2.1 秒。',
            },
          ],
        },
        {
          pageNumber: 2,
          chunks: [
            {
              chunkId: 'lj_c4',
              page: 2,
              section: '工作履历明细（时间线核验）',
              bbox: [48, 84, 540, 165],
              highlightType: 'conflict',
              text: '工作履历：2024.06 - 2025.09 智云科技 AI 工程师（1.3 年）；2025.10 - 2026.12 某电商平台开发工程师（1.2 年）。注：两段全职履历合计 2.5 年。',
            },
          ],
        },
      ],
    },
  },
  {
    id: 'cand-chensiyao',
    name: '陈思瑶',
    title: '大模型与多智能体研发（应届硕士）',
    city: '北京',
    education: '硕士',
    school: '中国科学院大学 · 人工智能',
    years: 1.8,
    skills: ['Python', 'FastAPI', 'LangGraph', 'RAG', 'Milvus', 'PyTorch', 'PostgreSQL'],
    retrieval: {
      sqlPrefilterPass: false, // 默认 2 年要求下预筛边界触发 HITL
      denseScore: 0.89,
      bm25Score: 0.78,
      rrfScore: 0.86,
      rerankScore: 0.91,
    },
    byJd: {
      'jd-agent-backend': {
        badge: '硬性不匹配',
        overallConfidence: 0.9,
        recommendation:
          '算法与 LangGraph 工程素养极高，但累计实习与试点年限为 1.8 年（略低于 JD 默认 2 年门槛）。可通过顶部「演示 HITL 澄清」触发 Checkpoint 人工放宽口径重算。',
        riskItems: ['工作/实习累计年限 1.8 年，低于默认硬性筛选阈值 2.0 年'],
        dimensions: [
          {
            dimensionId: 'dim-orchestration',
            status: 'matched',
            score: 91,
            confidence: 0.92,
            summary: '主导科研/工业级 Multi-Agent 编排框架，具备 LangGraph Checkpoint 与动态子图分发实践。',
            proEvidence: ['多任务动态路由与状态持久化'],
            evidenceRefs: [
              {
                chunkId: 'cs_c1',
                page: 1,
                quote: '实习期间在某头部大厂 AI Lab 负责 LangGraph 多智能体任务调度引擎，实现子任务并发派发与 Checkpoint 断点续传，任务完成率提升 19%。',
                matchType: 'exact_continuous',
                confidence: 0.94,
              },
            ],
            subagentLatencyMs: 390,
          },
          {
            dimensionId: 'dim-rag',
            status: 'matched',
            score: 90,
            confidence: 0.91,
            summary: '熟悉 Milvus 向量召回与 BGE-Reranker 精排调优，擅长长文档切片策略。',
            proEvidence: ['结构化语义切块 + 精排优化'],
            evidenceRefs: [
              {
                chunkId: 'cs_c2',
                page: 1,
                quote: '设计基于标题树的结构化切块与 BGE-Reranker 精排管线，长文档问答 Recall@5 由 76% 提升至 91%。',
                matchType: 'exact_continuous',
                confidence: 0.92,
              },
            ],
            subagentLatencyMs: 360,
          },
          {
            dimensionId: 'dim-storage',
            status: 'matched',
            score: 80,
            confidence: 0.84,
            summary: '熟练使用 FastAPI + PostgreSQL + Milvus，大规模生产并发经验尚浅。',
            proEvidence: ['FastAPI 异步服务搭建'],
            evidenceRefs: [
              {
                chunkId: 'cs_c1',
                page: 1,
                quote: '基于 FastAPI 与 PostgreSQL 构建评测任务后台与实验记录持久化库。',
                matchType: 'exact_continuous',
                confidence: 0.85,
              },
            ],
            subagentLatencyMs: 310,
          },
          {
            dimensionId: 'dim-eval',
            status: 'matched',
            score: 88,
            confidence: 0.89,
            summary: '具备 RAGAS 与 LLM-as-Judge 自动化评测经验。',
            proEvidence: ['自动化评测流水线'],
            evidenceRefs: [
              {
                chunkId: 'cs_c2',
                page: 1,
                quote: '搭建基于 RAGAS 与自定义规则的自动化回归评测脚本，覆盖 200+ 领域测试集。',
                matchType: 'exact_continuous',
                confidence: 0.9,
              },
            ],
            subagentLatencyMs: 340,
          },
        ],
      },
      'jd-java-dist': {
        badge: '硬性不匹配',
        overallConfidence: 0.94,
        recommendation: '偏重 Python 算法与 Agent 研发，不匹配 Java 分布式系统岗位。',
        riskItems: ['无 Java 经验', '年限不足 3 年'],
        dimensions: [
          { dimensionId: 'dim-java', status: 'mismatch', score: 15, confidence: 0.96, summary: '主栈为 Python，无 Java 经验。', proEvidence: [], evidenceRefs: [], subagentLatencyMs: 170 },
          { dimensionId: 'dim-mysql', status: 'matched', score: 72, confidence: 0.78, summary: '具备基础关系型数据库使用经验。', proEvidence: [], evidenceRefs: [], subagentLatencyMs: 200 },
          { dimensionId: 'dim-cache', status: 'missing_evidence', score: null, confidence: 0.5, summary: '缺少缓存架构描述。', proEvidence: [], evidenceRefs: [], subagentLatencyMs: 190 },
          { dimensionId: 'dim-delivery', status: 'matched', score: 80, confidence: 0.82, summary: '实验与评测文档规范。', proEvidence: [], evidenceRefs: [], subagentLatencyMs: 210 },
        ],
      },
    },
    resumeDoc: {
      docId: 'doc_chensiyao_2026',
      docVersion: 'v1.2-20261208',
      sha256: '1f9a23b0c4e1...8a73',
      minioKey: 's3://talent-resumes/2026/12/chensiyao_v1.2.pdf',
      parsedBy: 'MinerU 1.3.2 (OCR + Layout Tree)',
      totalPages: 1,
      pages: [
        {
          pageNumber: 1,
          chunks: [
            {
              chunkId: 'cs_c1',
              page: 1,
              section: '实习经历 · 多智能体任务调度引擎（1.8 年）',
              bbox: [48, 120, 540, 210],
              highlightType: 'positive',
              text: '• 实习期间在某头部大厂 AI Lab 负责 LangGraph 多智能体任务调度引擎，实现子任务并发派发与 Checkpoint 断点续传，任务完成率提升 19%；基于 FastAPI 与 PostgreSQL 构建评测任务后台与实验记录持久化库。',
            },
            {
              chunkId: 'cs_c2',
              page: 1,
              section: '项目经历 · 长文档 RAG 精排与评测',
              bbox: [48, 222, 540, 310],
              highlightType: 'positive',
              text: '• 设计基于标题树的结构化切块与 BGE-Reranker 精排管线，长文档问答 Recall@5 由 76% 提升至 91%；搭建基于 RAGAS 与自定义规则的自动化回归评测脚本，覆盖 200+ 领域测试集。',
            },
          ],
        },
      ],
    },
  },
  {
    id: 'cand-zhaomingxuan',
    name: '赵明轩',
    title: '资深 Java 分布式后端工程师',
    city: '北京',
    education: '本科',
    school: '北京科技大学 · 计算机科学与技术',
    years: 4.5,
    skills: ['Java', 'SpringBoot', 'MySQL', 'Redis', 'MyBatis-Plus', 'Kafka', 'Docker'],
    retrieval: {
      sqlPrefilterPass: false, // 对于 AI Agent 岗位缺 LangGraph/RAG
      denseScore: 0.42,
      bm25Score: 0.35,
      rrfScore: 0.39,
      rerankScore: 0.38,
    },
    byJd: {
      'jd-agent-backend': {
        badge: '硬性不匹配',
        overallConfidence: 0.96,
        recommendation: '优秀的传统 Java 高并发后端工程师，但完全缺少 Python、LangGraph 与 RAG 实战，未通过 Query Plan 硬性预筛。',
        riskItems: ['不具备 Python / LangGraph / RAG 技能栈'],
        dimensions: [
          {
            dimensionId: 'dim-orchestration',
            status: 'mismatch',
            score: 18,
            confidence: 0.97,
            summary: '无 LLM Agent 与状态机编排经历。',
            proEvidence: [],
            evidenceRefs: [],
            subagentLatencyMs: 210,
          },
          {
            dimensionId: 'dim-rag',
            status: 'mismatch',
            score: 15,
            confidence: 0.97,
            summary: '无向量检索与 RAG 链路经历。',
            proEvidence: [],
            evidenceRefs: [],
            subagentLatencyMs: 195,
          },
          {
            dimensionId: 'dim-storage',
            status: 'matched',
            score: 88,
            confidence: 0.92,
            summary: '在 MySQL、Redis、Kafka 高并发后端存储治理上非常扎实。',
            proEvidence: ['多级缓存 + 分布式锁防超卖'],
            evidenceRefs: [
              {
                chunkId: 'zm_x2',
                page: 1,
                quote: '采用 Redis + Caffeine 多级缓存与 Redisson 分布式锁保护秒杀库存扣减，支撑 1.2w QPS 零超卖。',
                matchType: 'exact_continuous',
                confidence: 0.94,
              },
            ],
            subagentLatencyMs: 290,
          },
          {
            dimensionId: 'dim-eval',
            status: 'missing_evidence',
            score: null,
            confidence: 0.6,
            summary: '无大模型评测经历，仅具备传统接口压测记录，记为 null。',
            proEvidence: [],
            evidenceRefs: [],
            subagentLatencyMs: 220,
          },
        ],
      },
      'jd-java-dist': {
        badge: '强推荐',
        overallConfidence: 0.95,
        recommendation: '4.5 年纯正 Java / SpringBoot / MySQL / Redis 高并发实战背景，完全匹配核心交易架构岗位需求。',
        riskItems: [],
        dimensions: [
          {
            dimensionId: 'dim-java',
            status: 'matched',
            score: 94,
            confidence: 0.96,
            summary: '精通 SpringBoot 3、MyBatis-Plus / MyBatis-Flex 及多线程并发与设计模式。',
            proEvidence: ['策略+模板+门面模式重构支付网关'],
            evidenceRefs: [
              {
                chunkId: 'zm_x1',
                page: 1,
                quote: '主导核心支付网关重构，运用策略模式、模板方法与门面模式收口 14 家渠道接入，核心链路代码复杂度下降 40%。',
                matchType: 'exact_continuous',
                confidence: 0.96,
              },
            ],
            subagentLatencyMs: 320,
          },
          {
            dimensionId: 'dim-mysql',
            status: 'matched',
            score: 92,
            confidence: 0.95,
            summary: '深入理解 MySQL MVCC、事务隔离级别与联合索引优化。',
            proEvidence: ['大表分页与索引回表治理'],
            evidenceRefs: [
              {
                chunkId: 'zm_x1',
                page: 1,
                quote: '基于 MVCC 机制与 Explain 执行计划治理千万级账务流水表，慢 SQL 数量下降 85%。',
                matchType: 'exact_continuous',
                confidence: 0.95,
              },
            ],
            subagentLatencyMs: 330,
          },
          {
            dimensionId: 'dim-cache',
            status: 'matched',
            score: 93,
            confidence: 0.95,
            summary: '熟练构建 Redis + Caffeine 多级缓存与 Redisson 分布式限流。',
            proEvidence: ['1.2w QPS 零超卖验证'],
            evidenceRefs: [
              {
                chunkId: 'zm_x2',
                page: 1,
                quote: '采用 Redis + Caffeine 多级缓存与 Redisson 分布式锁保护秒杀库存扣减，支撑 1.2w QPS 零超卖。',
                matchType: 'exact_continuous',
                confidence: 0.96,
              },
            ],
            subagentLatencyMs: 300,
          },
          {
            dimensionId: 'dim-delivery',
            status: 'matched',
            score: 89,
            confidence: 0.9,
            summary: '具备完整容器化发布与线上全链路压测交付经验。',
            proEvidence: ['Docker + 全链路压测'],
            evidenceRefs: [
              {
                chunkId: 'zm_x2',
                page: 1,
                quote: '主导双十一前全链路压测与限流阈值演练，保障大促期间接口可用性 99.99%。',
                matchType: 'exact_continuous',
                confidence: 0.91,
              },
            ],
            subagentLatencyMs: 280,
          },
        ],
      },
    },
    resumeDoc: {
      docId: 'doc_zhaomingxuan_2026',
      docVersion: 'v4.0-20261125',
      sha256: '5d82c1f09a33...6c12',
      minioKey: 's3://talent-resumes/2026/11/zhaomingxuan_v4.0.pdf',
      parsedBy: 'MinerU 1.3.2 (OCR + Layout Tree)',
      totalPages: 1,
      pages: [
        {
          pageNumber: 1,
          chunks: [
            {
              chunkId: 'zm_x1',
              page: 1,
              section: '核心项目 · 高并发支付与账务网关',
              bbox: [48, 118, 540, 204],
              highlightType: 'positive',
              text: '• 主导核心支付网关重构，运用策略模式、模板方法与门面模式收口 14 家渠道接入，核心链路代码复杂度下降 40%；基于 MVCC 机制与 Explain 执行计划治理千万级账务流水表，慢 SQL 数量下降 85%。',
            },
            {
              chunkId: 'zm_x2',
              page: 1,
              section: '核心项目 · 多级缓存与大促稳定性保障',
              bbox: [48, 218, 540, 298],
              highlightType: 'positive',
              text: '• 采用 Redis + Caffeine 多级缓存与 Redisson 分布式锁保护秒杀库存扣减，支撑 1.2w QPS 零超卖；主导双十一前全链路压测与限流阈值演练，保障大促期间接口可用性 99.99%。',
            },
          ],
        },
      ],
    },
  },
];

export const LANGGRAPH_TRACE_STEPS: LangGraphTraceStep[] = [
  {
    id: 'step-1',
    nodeName: 'query_plan_node',
    title: '1. Pydantic Query Plan 意图拆分',
    durationMs: 145,
    status: 'done',
    summary: '将 JD 拆分为硬性结构化过滤条件与语义检索描述，严格隔离 LLM 与底层 SQL。',
    details: [
      '硬性字段校验通过白名单：city, edu_rank, years, skills',
      '生成只读 SQLAlchemy 参数化查询模板（模型不直接拼写 SQL）',
    ],
  },
  {
    id: 'step-2',
    nodeName: 'composite_retrieval_node',
    title: '2. SQL 预筛 + 双路召回 / RRF / Cross-Encoder 精排',
    durationMs: 310,
    status: 'done',
    summary: '1,200 份候选人简历 → SQL 预筛 42 人 → 稠密+BM25 双路 RRF 融合 Top-15 → Cross-Encoder 精排 Top-5。',
    details: [
      'PostgreSQL 参数化预筛过滤 96.5% 不合规简历',
      'Milvus 稠密向量与 BM25 稀疏检索经 RRF (k=60) 融合；空集直接早停',
    ],
  },
  {
    id: 'step-3',
    nodeName: 'dynamic_dimensions_node',
    title: '3. 动态评估维度生成',
    durationMs: 190,
    status: 'done',
    summary: '依据当前 JD 真实职责动态生成 4 个评估维度与初始权重（不使用僵化固定评分模板）。',
    details: [
      '生成维度：Agent 编排与工程化(35%) · RAG 与检索引擎(30%) · 后端架构与存储(20%) · 评测与业务交付(15%)',
    ],
  },
  {
    id: 'step-4',
    nodeName: 'parallel_subagent_map',
    title: '4. 候选人 × 维度并行 Subagent 证据抽取',
    durationMs: 510,
    status: 'isolated_warning',
    summary: '通过 Send() 并发派发 16 个评估子分支；其中 1 个分支超时降级并在分支内安全隔离，未阻塞主图。',
    details: [
      '业务 State 与只读 Runtime Context 隔离，子分支仅输出事实与候选引用区间',
      '单分支异常（周明哲 × 评测与业务交付）触发降级策略并标记 missing_evidence',
    ],
    branches: [
      { id: 'b1', candidateName: '林致远', dimensionName: 'Agent 编排与工程化', status: 'completed', latencyMs: 420, note: '抽取 2 条连续引用' },
      { id: 'b2', candidateName: '林致远', dimensionName: 'RAG 与检索引擎', status: 'completed', latencyMs: 390, note: '抽取 1 条连续引用' },
      { id: 'b3', candidateName: '周明哲', dimensionName: 'RAG 与检索引擎', status: 'completed', latencyMs: 395, note: '抽取 1 条连续引用' },
      { id: 'b4', candidateName: '周明哲', dimensionName: '评测与业务交付', status: 'degraded_isolated', latencyMs: 510, note: '证据不足 · 分支内隔离降级记 null' },
      { id: 'b5', candidateName: '陆嘉豪', dimensionName: '后端架构与存储', status: 'completed', latencyMs: 440, note: '检测到工作年限前后冲突' },
    ],
  },
  {
    id: 'step-5',
    nodeName: 'evidence_protocol_verifier',
    title: '5. 可信证据协议程序化二次鉴权',
    durationMs: 120,
    status: 'done',
    summary: '后端定级节点逐条核验引用原文连续匹配、文档版本坐标与事实去重/冲突，最终落盘评分与证据状态。',
    details: [
      '缺失与冲突严格落盘 null（而非 0 分），区分「真实不匹配 / 证据不足 / 材料冲突」',
      '100% 消除跨文档版本幽灵引用；越权引用统一拦截',
    ],
  },
  {
    id: 'step-6',
    nodeName: 'report_synthesizer_node',
    title: '6. 候选人排序与可回溯报告合成',
    durationMs: 165,
    status: 'done',
    summary: '按加权得分、置信度与风险项生成 HR 可直接横向对比的决策榜单与 Markdown 报告。',
    details: ['端到端耗时：1.44s（含并发子图） · Checkpoint 快照已持久化'],
  },
];

export const MCP_AUDIT_LOGS: McpAuditLog[] = [
  {
    id: 'mcp-1',
    timestamp: '22:08:11.104',
    toolName: 'get_jd_spec',
    transport: 'MCP Streamable HTTP',
    scope: 'tenant:hr_bj_01 · read_only',
    httpStatus: 200,
    latencyMs: 18,
    tokenIdentityOnly: true,
    rawTextRedacted: true,
    circuitState: 'CLOSED',
    retryCount: 0,
    note: 'Token 鉴权通过，返回结构化 JD 规格与白名单字段',
  },
  {
    id: 'mcp-2',
    timestamp: '22:08:11.290',
    toolName: 'search_candidates',
    transport: 'MCP Streamable HTTP',
    scope: 'tenant:hr_bj_01 · read_only',
    httpStatus: 200,
    latencyMs: 84,
    tokenIdentityOnly: true,
    rawTextRedacted: true,
    circuitState: 'CLOSED',
    retryCount: 0,
    note: '执行参数化预筛 + RRF 召回，返回 5 名候选人脱敏 ID 与版本指针',
  },
  {
    id: 'mcp-3',
    timestamp: '22:08:11.642',
    toolName: 'fetch_evidence_chunk',
    transport: 'MCP Streamable HTTP',
    scope: 'tenant:hr_bj_01 · read_only',
    httpStatus: 200,
    latencyMs: 36,
    tokenIdentityOnly: true,
    rawTextRedacted: true,
    circuitState: 'CLOSED',
    retryCount: 1,
    note: '二次鉴权校验 doc_version=v3.2 一致，审计日志已脱敏简历原文',
  },
  {
    id: 'mcp-4',
    timestamp: '22:08:12.015',
    toolName: 'fetch_evidence_chunk',
    transport: 'MCP Streamable HTTP',
    scope: 'tenant:hr_sh_09 (越权探测拦截)',
    httpStatus: 404,
    latencyMs: 9,
    tokenIdentityOnly: true,
    rawTextRedacted: true,
    circuitState: 'CLOSED',
    retryCount: 0,
    note: 'Token 租户与目标档案不匹配，执行统一 404 静默隔离策略（防资源存在性探测）',
  },
];

/**
 * 计算候选人在当前动态权重下的加权总分。
 * 注意：status 为 missing_evidence / conflict 且 score 为 null 的维度不直接算作 0 分，
 * 而是从有效分母中剥离并由 UI 显式提示「存在 null 维度，需复核」。
 */
export function computeWeightedScore(
  dimensions: DimensionEval[],
  weights: Record<string, number>,
): { weightedScore: number; hasNullDimension: boolean; nullCount: number } {
  let validWeightSum = 0;
  let weightedSum = 0;
  let nullCount = 0;

  for (const dim of dimensions) {
    const w = weights[dim.dimensionId] ?? 0;
    if (dim.score === null) {
      nullCount += 1;
      continue;
    }
    validWeightSum += w;
    weightedSum += dim.score * w;
  }

  if (validWeightSum === 0) {
    return { weightedScore: 0, hasNullDimension: nullCount > 0, nullCount };
  }

  return {
    weightedScore: Math.round(weightedSum / validWeightSum),
    hasNullDimension: nullCount > 0,
    nullCount,
  };
}
