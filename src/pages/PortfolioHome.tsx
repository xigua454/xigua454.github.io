import React from 'react';
import {
  ArrowRight,
  Bot,
  Database,
  ExternalLink,
  FileSearch,
  Gauge,
  GitBranch,
  Headset,
  Layers,
  ServerCog,
  ShieldCheck,
  Target,
  UserCheck,
  type LucideIcon,
} from 'lucide-react';
import type { RoutePath } from '../components/Navbar';

interface PortfolioHomeProps {
  onNavigate: (route: RoutePath) => void;
}

const HIGHLIGHT_METRICS: { icon: LucideIcon; value: string; label: string; detail: string }[] = [
  {
    icon: Target,
    value: '92.6% / 96.3%',
    label: '320 条 Golden Dataset 实测',
    detail: 'Top-10 召回率 92.6%，推荐结论引用支持率 96.3%，越权拦截率 100%',
  },
  {
    icon: Database,
    value: '54% → 78%',
    label: 'Schema Linking 复杂问数准确率',
    detail: 'OpsQuery 指标 RAG + 表字段注释化，SQL 可执行率达 92%',
  },
  {
    icon: Gauge,
    value: '1.3 – 2.1s',
    label: 'Kora 单轮问答端到端延迟',
    detail: '覆盖查询改写、Milvus 召回、LLM 精排与三级记忆上下文组装',
  },
];

type ProjectTone = { accent: string; icon: LucideIcon };

const PROJECTS: {
  id: string;
  route: RoutePath;
  title: string;
  subtitle: string;
  period: string;
  description: string;
  highlights: string[];
  stack: string[];
  githubUrl: string;
  featured?: boolean;
  tone: ProjectTone;
}[] = [
  {
    id: 'talent-eval',
    route: '/talent-eval',
    title: '智聘人才决策系统',
    subtitle: 'HR 智能评估与可信证据核验台',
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
    featured: true,
    tone: { accent: '#1664FF', icon: UserCheck },
  },
  {
    id: 'ops-query',
    route: '/ops-query',
    title: 'OpsQuery 运维数问平台',
    subtitle: 'IT 运维自然语言问数控制台',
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
    tone: { accent: '#0F6B82', icon: ServerCog },
  },
  {
    id: 'kora-chat',
    route: '/kora-chat',
    title: 'Kora 智能客户服务平台',
    subtitle: '电商客服 + 知识文档双路工作台',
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
    tone: { accent: '#0F766E', icon: Headset },
  },
];

const TECH_GROUPS = [
  {
    icon: Bot,
    title: 'AI Agent 编排与协议',
    items: [
      'LangGraph (StateGraph / Checkpoint / HITL)',
      'LangChain / Spring AI',
      'MCP Streamable HTTP',
      'Plan-and-Execute / ReAct',
    ],
  },
  {
    icon: FileSearch,
    title: 'RAG 检索与可信评测',
    items: [
      'Milvus / Chroma / Qdrant',
      'Dense + BM25 + RRF + Cross-Encoder',
      'Schema Linking / Text2SQL',
      'Golden Dataset & LLM-as-Judge',
    ],
  },
  {
    icon: Database,
    title: 'Python / Java 工程后端',
    items: [
      'FastAPI 异步编排 & SSE',
      'SpringBoot 3 / MyBatis-Plus / Flex',
      'PostgreSQL / MySQL MVCC 调优',
      'Redis + Caffeine / Redisson / MinIO',
    ],
  },
];

const ProjectCard: React.FC<{
  project: (typeof PROJECTS)[number];
  onNavigate: (route: RoutePath) => void;
}> = ({ project, onNavigate }) => {
  const Icon = project.tone.icon;
  const isFeatured = project.featured === true;

  return (
    <article
      className={`surface-card surface-card-interactive relative flex flex-col justify-between overflow-hidden p-5 sm:p-6 ${
        isFeatured ? 'lg:col-span-2' : ''
      }`}
    >
      <span
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-[3px]"
        style={{ backgroundColor: project.tone.accent }}
      />

      <div className={isFeatured ? 'lg:flex lg:items-start lg:gap-8' : ''}>
        <div className={isFeatured ? 'lg:min-w-0 lg:flex-1' : ''}>
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
                style={{
                  backgroundColor: `${project.tone.accent}14`,
                  color: project.tone.accent,
                }}
              >
                <Icon className="h-[18px] w-[18px]" />
              </span>
              <div className="min-w-0">
                <h3 className="truncate text-[16px] font-semibold tracking-tight text-[#1F2329]">
                  {project.title}
                </h3>
                <p className="truncate text-[12px] text-[#646A73]">{project.subtitle}</p>
              </div>
            </div>
            <span className="shrink-0 font-mono text-[11px] text-[#8F959E]">{project.period}</span>
          </div>

          <p className="mt-3.5 text-[13px] leading-relaxed text-[#4E5358]">
            {project.description}
          </p>
        </div>

        <div className={isFeatured ? 'lg:w-[400px] lg:shrink-0' : ''}>
          <ul className="mt-4 space-y-2">
            {project.highlights.map((h) => (
              <li key={h} className="flex items-start gap-2 text-[12px] leading-relaxed text-[#4E5358]">
                <span
                  aria-hidden="true"
                  className="mt-[7px] h-1 w-1 shrink-0 rounded-full"
                  style={{ backgroundColor: project.tone.accent }}
                />
                <span>{h}</span>
              </li>
            ))}
          </ul>

          <div className="mt-4 flex flex-wrap gap-1.5">
            {project.stack.map((tech) => (
              <span
                key={tech}
                className="rounded bg-[#F5F6F8] px-2 py-0.5 font-mono text-[11px] text-[#646A73]"
              >
                {tech}
              </span>
            ))}
          </div>

          <div className="mt-5 flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate(project.route)}
              className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-md bg-[#1F2329] px-3 py-1.5 text-[12px] font-semibold text-white transition-opacity hover:opacity-90"
            >
              <span>进入业务工作台</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <a
              href={project.githubUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-[#E5E6EB] bg-white px-3 py-1.5 text-[12px] font-medium text-[#4E5358] transition-colors hover:bg-[#F5F6F8] hover:text-[#1F2329]"
              title="仓库说明与架构文档"
            >
              <span>Repo</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      </div>
    </article>
  );
};

export const PortfolioHome: React.FC<PortfolioHomeProps> = ({ onNavigate }) => {
  return (
    <main className="mx-auto max-w-[1160px] px-4 pt-6 pb-8 sm:px-6 sm:pt-8">
      {/* Hero: clean, no glow, no gradient type */}
      <section className="surface-card p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-center lg:gap-10">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E6EB] px-2.5 py-1 text-[11px] font-medium text-[#646A73]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#1F2329]" />
              <span>企业级 AI Agent 工程架构与业务决策套件</span>
            </div>

            <h1 className="mt-4 text-[26px] leading-[1.25] font-semibold tracking-tight text-[#1F2329] sm:text-[32px]">
              xigua454 <span className="font-normal text-[#C9CDD4]">/</span> Agent 工程化与可信
              RAG 系统实践
            </h1>

            <p className="mt-3.5 text-[14px] leading-7 text-[#4E5358]">
              面向高合规与高确定性企业场景，覆盖
              <strong className="font-semibold text-[#1F2329]">
                智能招聘决策、IT 运维监控问数、智能客服与知识库
              </strong>
              三大核心工作台，完整落地多智能体状态编排、复合检索精排、原件级证据溯源与角色行级权限隔离。
            </p>

            <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={() => onNavigate('/talent-eval')}
                className="btn-primary w-full text-[13px] sm:w-auto"
              >
                <span>进入智聘人才决策系统</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <a
                href="https://github.com/xigua454"
                target="_blank"
                rel="noreferrer"
                className="btn-secondary w-full text-[13px] sm:w-auto"
              >
                <GitBranch className="h-4 w-4 text-[#646A73]" />
                <span>访问 GitHub 主页</span>
                <ExternalLink className="h-3.5 w-3.5 text-[#8F959E]" />
              </a>
            </div>
          </div>

          <div className="grid shrink-0 grid-cols-1 gap-2.5 sm:grid-cols-3 lg:w-[380px] lg:grid-cols-1">
            {HIGHLIGHT_METRICS.map((m) => {
              const Icon = m.icon;
              return (
                <div key={m.label} className="surface-panel px-3.5 py-3">
                  <div className="flex items-start gap-2.5">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#E5E6EB] bg-white text-[#1F2329]">
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0">
                      <div className="font-mono text-[17px] font-semibold tracking-tight text-[#1F2329] tabular-nums">
                        {m.value}
                      </div>
                      <div className="text-[12px] font-medium text-[#4E5358]">{m.label}</div>
                    </div>
                  </div>
                  <p className="mt-2 text-[11px] leading-relaxed text-[#8F959E]">{m.detail}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Projects Matrix: 1 flagship horizontal card + 2 side-by-side cards */}
      <section className="mt-8">
        <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-[17px] font-semibold tracking-tight text-[#1F2329]">
              核心项目工作台矩阵
            </h2>
            <p className="mt-1 text-[12px] text-[#646A73]">
              点击任意项目卡片进入对应控制台，查看结构化状态流转与可回溯设计
            </p>
          </div>
          <span className="hidden text-[12px] text-[#8F959E] sm:inline">
            北京 · AI Agent 工程化实践 · GitHub @xigua454
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {PROJECTS.map((proj) => (
            <ProjectCard key={proj.id} project={proj} onNavigate={onNavigate} />
          ))}
        </div>
      </section>

      {/* Tech Stack Matrix */}
      <section className="surface-card mt-8 p-5 sm:p-6">
        <div className="mb-4 flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-md border border-[#E5E6EB] bg-white text-[#1F2329]">
            <Layers className="h-3.5 w-3.5" />
          </span>
          <h2 className="text-[15px] font-semibold tracking-tight text-[#1F2329]">
            平台底层技术架构矩阵
          </h2>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {TECH_GROUPS.map((g) => {
            const Icon = g.icon;
            return (
              <div key={g.title} className="surface-panel p-4">
                <div className="flex items-center gap-2 text-[13px] font-semibold text-[#1F2329]">
                  <Icon className="h-3.5 w-3.5 text-[#646A73]" />
                  <span>{g.title}</span>
                </div>
                <ul className="mt-2.5 space-y-1.5">
                  {g.items.map((item) => (
                    <li key={item} className="font-mono text-[11px] leading-relaxed text-[#646A73]">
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
