import React from 'react';
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Database,
  ExternalLink,
  FileSearch,
  GitBranch,
  Layers,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import type { RoutePath } from '../components/Navbar';

interface PortfolioHomeProps {
  onNavigate: (route: RoutePath) => void;
}

const HIGHLIGHT_METRICS = [
  {
    value: '92.6% / 96.3%',
    label: '320 条 Golden Dataset 实测',
    detail: 'Top-10 召回率 92.6%，推荐结论引用支持率 96.3%，越权测试 100%',
  },
  {
    value: '54% → 78%',
    label: 'Schema Linking 复杂问数准确率',
    detail: 'OpsQuery 指标 RAG + 表字段注释化，SQL 可执行率达 92%',
  },
  {
    value: '1.3 – 2.1s',
    label: 'Kora 单轮问答端到端延迟',
    detail: '覆盖查询改写、Milvus 召回、LLM 精排与三级记忆上下文组装',
  },
];

const PROJECTS: {
  id: string;
  route: RoutePath;
  title: string;
  subtitle: string;
  statusLabel: string;
  statusTone: 'live' | 'preview';
  period: string;
  description: string;
  highlights: string[];
  stack: string[];
  githubUrl: string;
}[] = [
  {
    id: 'talent-eval',
    route: '/talent-eval',
    title: '智聘人才决策系统',
    subtitle: 'HR 智能评估与可信证据核验台',
    statusLabel: '已上线 · 可交互体验',
    statusTone: 'live',
    period: '2026.06 – 2026.10',
    description:
      '面向企业招聘筛选场景，打通「PDF 解析入库 → SQL 硬条件预筛 → 双路 RRF 召回精排 → LangGraph 多 Agent 并行取证 → 证据化报告」全链路。',
    highlights: [
      'LangGraph 状态隔离、候选人 × 维度并行 Subagent 与 HITL Checkpoint 局部重跑',
      '可信证据协议：原文连续匹配 + 程序定级，缺失/冲突严格记 null 而非 0 分',
      'PostgreSQL / MinIO / Redis / Milvus 四存储分离 + MCP 只读工具越权 404 隔离',
    ],
    stack: ['Python', 'FastAPI', 'LangGraph', 'Milvus', 'PostgreSQL', 'MinIO', 'MCP SDK'],
    githubUrl: 'https://github.com/xigua454/talent-eval-agent',
  },
  {
    id: 'ops-query',
    route: '/ops-query',
    title: 'OpsQuery 运维数问平台',
    subtitle: 'IT 运维自然语言问数控制台',
    statusLabel: '已上线 · 可交互体验',
    statusTone: 'live',
    period: '2026.03 – 2026.06',
    description:
      '面向 IT 运维与机房运营的自然语言问数平台，将运维问题自动拆解并转换为带角色行级权限过滤的安全 SQL 执行。',
    highlights: [
      'Schema Linking + 指标知识库 RAG，多表关联准确率由 54% 提升至 78%',
      'Plan-and-Execute 多步拆解架构与 SSE 流式响应，执行路径全链路可追踪',
      '按机房/团队隔离的角色行级数据权限 + Docker Compose 一键容器化交付',
    ],
    stack: ['Python', 'FastAPI', 'LangChain', 'Text2SQL', 'PostgreSQL', 'Docker'],
    githubUrl: 'https://github.com/xigua454/opsquery-chatbi',
  },
  {
    id: 'kora-chat',
    route: '/kora-chat',
    title: 'Kora 智能客户服务平台',
    subtitle: '电商客服 + 知识文档双路工作台',
    statusLabel: '已上线 · 可交互体验',
    statusTone: 'live',
    period: '2025.11 – 2026.01',
    description:
      '统一规则化客服对话与 PDF/URL 知识文档问答的智能平台，通过 LangGraph 条件路由与三级记忆保障多轮一致性与答案可溯源。',
    highlights: [
      '三级意图识别 + conditional_edges 双路统一编排，支持单节点异常降级',
      '查询改写 + 召回 Top-10 + LLM 精排 Top-4，返回原文/页码/双阶段分数 Evidence',
      '事实 → 增量摘要（每 12 条触发）→ 近期消息三级记忆架构，严控上下文溢出',
    ],
    stack: ['Python', 'LangGraph', 'DashScope', 'Milvus', 'Chroma', 'PyMuPDF'],
    githubUrl: 'https://gitee.com/xigua454/lingyu-chat',
  },
];

const TECH_GROUPS = [
  {
    icon: Bot,
    title: 'AI Agent 编排与协议',
    items: ['LangGraph (StateGraph / Checkpoint / HITL)', 'LangChain / Spring AI', 'MCP Streamable HTTP', 'Plan-and-Execute / ReAct'],
  },
  {
    icon: FileSearch,
    title: 'RAG 检索与可信评测',
    items: ['Milvus / Chroma / Qdrant', 'Dense + BM25 + RRF + Cross-Encoder', 'Schema Linking / Text2SQL', 'Golden Dataset & LLM-as-Judge'],
  },
  {
    icon: Database,
    title: 'Python / Java 工程后端',
    items: ['FastAPI 异步编排 & SSE', 'SpringBoot 3 / MyBatis-Plus / Flex', 'PostgreSQL / MySQL MVCC 调优', 'Redis + Caffeine / Redisson / MinIO'],
  },
];

export const PortfolioHome: React.FC<PortfolioHomeProps> = ({ onNavigate }) => {
  return (
    <main className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:py-10">
      {/* Hero Section */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-3xl space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>AI Agent 应用开发工程师 · 可交互线上作品集（纯静态 Mock 引擎）</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              xigua454 <span className="font-normal text-slate-400">/</span>{' '}
              <span className="text-blue-600">Agent 工程化与可信 RAG 系统实践</span>
            </h1>
            <p className="text-sm leading-relaxed text-slate-600 sm:text-[15px]">
              计算机科学与技术本科（2026 届），具备 Java 高并发后端与 Python 多智能体全链路开发经验。
              本站将简历中的三大核心项目重构为<strong className="font-semibold text-slate-800">可实际点击操作的前端工作台</strong>，
              无需后端 API 与密钥即可直观验证检索链路、LangGraph 状态流转、证据溯源与权限隔离设计。
            </p>
            <div className="flex flex-col gap-2.5 pt-1 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
              <button
                type="button"
                onClick={() => onNavigate('/talent-eval')}
                className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white shadow-xs transition-colors hover:bg-blue-700 sm:w-auto"
              >
                <span>立即体验：智聘人才决策系统</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <a
                href="https://github.com/xigua454"
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 sm:w-auto"
              >
                <GitBranch className="h-4 w-4 text-slate-500" />
                <span>访问 GitHub 主页</span>
                <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
              </a>
            </div>
          </div>

          <div className="grid shrink-0 grid-cols-1 gap-3 sm:grid-cols-3 lg:w-[460px] lg:grid-cols-1">
            {HIGHLIGHT_METRICS.map((m) => (
              <div
                key={m.label}
                className="rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-3.5"
              >
                <div className="flex flex-col gap-1 lg:flex-row lg:items-baseline lg:justify-between">
                  <span className="whitespace-nowrap font-mono text-[clamp(1.125rem,4.2vw,1.3rem)] font-bold tracking-tight text-slate-900 tabular-nums">
                    {m.value}
                  </span>
                  <span className="text-xs font-medium text-blue-700">{m.label}</span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-500">{m.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Projects Matrix */}
      <section className="mt-8">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">核心项目工作台矩阵</h2>
            <p className="text-xs text-slate-500">
              点击任意项目卡片进入对应控制台，查看结构化状态流转与可回溯设计
            </p>
          </div>
          <span className="hidden items-center gap-1.5 text-xs text-slate-500 sm:inline-flex">
            <Terminal className="h-3.5 w-3.5" />
            <span>北京 · AI Agent 工程化实践 · GitHub @xigua454</span>
          </span>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {PROJECTS.map((proj) => {
            const isLive = proj.statusTone === 'live';
            return (
              <article
                key={proj.id}
                className={`flex flex-col justify-between rounded-xl border bg-white p-5 transition-all ${
                  isLive
                    ? 'border-blue-200 shadow-sm ring-1 ring-blue-100 hover:border-blue-300'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        isLive
                          ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          isLive ? 'bg-emerald-500' : 'bg-slate-400'
                        }`}
                      />
                      {proj.statusLabel}
                    </span>
                    <span className="font-mono text-[11px] text-slate-400">{proj.period}</span>
                  </div>

                  <h3 className="mt-3 text-base font-bold text-slate-900">{proj.title}</h3>
                  <p className="text-xs font-medium text-blue-600">{proj.subtitle}</p>
                  <p className="mt-2.5 text-xs leading-relaxed text-slate-600">{proj.description}</p>

                  <ul className="mt-3.5 space-y-2">
                    {proj.highlights.map((h) => (
                      <li key={h} className="flex items-start gap-2 text-xs text-slate-700">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-5 border-t border-slate-100 pt-4">
                  <div className="flex flex-wrap gap-1.5">
                    {proj.stack.map((tech) => (
                      <span
                        key={tech}
                        className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] text-slate-600"
                      >
                        {tech}
                      </span>
                    ))}
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onNavigate(proj.route)}
                      className={`inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                        isLive
                          ? 'bg-blue-600 text-white hover:bg-blue-700'
                          : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <span>{isLive ? '进入可交互工作台' : '查看架构预览'}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                    <a
                      href={proj.githubUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
                      title="仓库说明与架构文档"
                    >
                      <span>Repo</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Tech Stack Matrix */}
      <section className="mt-8 rounded-xl border border-slate-200 bg-white p-6">
        <div className="mb-4 flex items-center gap-2">
          <Layers className="h-4 w-4 text-blue-600" />
          <h2 className="text-base font-semibold text-slate-900">工程技术栈矩阵（与简历对齐）</h2>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {TECH_GROUPS.map((g) => {
            const Icon = g.icon;
            return (
              <div key={g.title} className="rounded-lg border border-slate-100 bg-slate-50/70 p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                  <Icon className="h-4 w-4 text-blue-600" />
                  <span>{g.title}</span>
                </div>
                <ul className="mt-2.5 space-y-1.5">
                  {g.items.map((item) => (
                    <li key={item} className="font-mono text-xs text-slate-600">
                      · {item}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
};
