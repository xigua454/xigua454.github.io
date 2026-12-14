import React from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Clock, Cpu, Layers, Shield } from 'lucide-react';
import type { RoutePath } from '../components/Navbar';

interface ComingSoonWorkbenchProps {
  project: 'ops-query' | 'kora-chat';
  onNavigate: (route: RoutePath) => void;
}

const PREVIEW_CONFIG = {
  'ops-query': {
    title: 'OpsQuery 运维数问平台',
    subtitle: 'Milestone 2 计划交付 · IT 运维自然语言问数控制台',
    badge: 'Plan-and-Execute · Schema Linking · 行级权限',
    summary:
      '正在按统一浅色企业级规范接入前端 Mock 引擎。将提供「华北机房主管」与「全网运维总监」角色切换器、高频运维问句一键触发、SSE 拟真流式输出及可折叠 SQL 执行链路面板。',
    metrics: [
      'Schema Linking 多表关联准确率：54% → 78%',
      '50 条自建样本：SQL 可执行率 92% · 结果准确率 82%',
      'Docker Compose 一键启动 + 按机房/团队行级隔离',
    ],
    modules: [
      {
        title: '1. Schema Linking + 指标 RAG',
        desc: '展示表结构字段注释化入库与向量+关键词混合召回命中过程，解决工单表/设备表/故障记录表字段错配。',
      },
      {
        title: '2. Plan-and-Execute 执行追踪',
        desc: '结构化展示复杂运维问句的多步拆解、中间结果传递与安全校验后的只读 SQL 生成。',
      },
      {
        title: '3. 角色行级权限隔离演示',
        desc: '同一句「查询上周 P1 故障与低在线率设备」，不同角色动态注入不同机房过滤条件并返回对应图表。',
      },
    ],
  },
  'kora-chat': {
    title: 'Kora 智能客户服务平台',
    subtitle: 'Milestone 2 计划交付 · 电商客服与知识文档双路工作台',
    badge: 'StateGraph 双路路由 · Evidence 溯源 · 三级记忆',
    summary:
      '正在按统一浅色企业级规范接入前端 Mock 引擎。将提供 PDF/URL 知识入库（MD5 去重复用演示）、多轮对话三级意图路由、[1][2] 引用角标溯源及实时三级记忆容量面板。',
    metrics: [
      '单轮端到端延迟：1.3 – 2.1 秒（含改写、召回、LLM 精排）',
      '四层架构 + 20 余核心模块，PDF MD5 索引二次提问免重建',
      '12 轮对话自动触发增量摘要，保障订单号/地址等关键事实不丢失',
    ],
    modules: [
      {
        title: '1. 三级意图识别与双路分流',
        desc: '实时标注「显式上下文 → 关键词命中 → LLM 意图」三级判定结果，自动路由至规则客服流或 RAG 文档流。',
      },
      {
        title: '2. 双阶段检索与 Evidence 溯源卡',
        desc: '展示 Milvus/Chroma 召回 Top-10 到 LLM 精排 Top-4 的分数对比，点击引用角标直接定位原文与页码。',
      },
      {
        title: '3. 事实 / 摘要 / 近期消息三级记忆面板',
        desc: '可视化呈现每 12 条消息合并一次增量摘要的过程，以及关键业务实体（订单号、地址）的持久化状态。',
      },
    ],
  },
};

export const ComingSoonWorkbench: React.FC<ComingSoonWorkbenchProps> = ({
  project,
  onNavigate,
}) => {
  const cfg = PREVIEW_CONFIG[project];

  return (
    <main className="mx-auto max-w-[1120px] px-4 py-8 sm:px-6">
      <div className="mb-4 flex items-center justify-between">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>返回作品集首页</span>
        </button>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-700">
          <Clock className="h-3 w-3" />
          <span>架构预览 · 下一阶段补齐交互引擎</span>
        </span>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="inline-flex items-center gap-1.5 rounded-md bg-blue-50 px-2.5 py-1 font-mono text-[11px] font-medium text-blue-700">
          <Cpu className="h-3.5 w-3.5" />
          <span>{cfg.badge}</span>
        </div>

        <h1 className="mt-3 text-2xl font-bold text-slate-900">{cfg.title}</h1>
        <p className="mt-1 text-sm font-medium text-blue-600">{cfg.subtitle}</p>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-600">{cfg.summary}</p>

        <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-3">
          {cfg.metrics.map((m) => (
            <div
              key={m}
              className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 text-xs font-medium text-slate-700"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>{m}</span>
            </div>
          ))}
        </div>

        <div className="mt-6 border-t border-slate-100 pt-6">
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Layers className="h-4 w-4 text-blue-600" />
            <span>已规划核心交互模块</span>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {cfg.modules.map((mod) => (
              <div key={mod.title} className="rounded-lg border border-slate-200 p-4">
                <h3 className="text-xs font-bold text-slate-900">{mod.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{mod.desc}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-blue-100 bg-blue-50/60 px-4 py-3">
          <div className="flex items-center gap-2 text-xs text-blue-900">
            <Shield className="h-4 w-4 text-blue-600" />
            <span>你可以先体验已完成全部交互与溯源闭环的「智聘人才决策系统」工作台。</span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/talent-eval')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <span>进入智聘工作台</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </section>
    </main>
  );
};
