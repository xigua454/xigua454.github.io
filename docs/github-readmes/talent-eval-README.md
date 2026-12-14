# 智聘人才决策系统（Talent Eval Agent）

> **面向中小企业招聘场景的可信多智能体人才评估与证据溯源系统**  
> 打通「PDF 简历解析入库 → SQL 硬条件预筛 → 混合召回与精排 → LangGraph 并行取证 → 可回溯证据化报告」全链路。

[![Online Demo](https://img.shields.io/badge/Online_Demo-GitHub_Pages-2563EB?style=for-the-badge)](https://xigua454.github.io/#/talent-eval)
[![Python](https://img.shields.io/badge/Python-3.11+-3776AB?style=flat-square&logo=python&logoColor=white)](https://www.python.org/)
[![LangGraph](https://img.shields.io/badge/LangGraph-Multi--Agent-10B981?style=flat-square)](https://github.com/langchain-ai/langgraph)
[![FastAPI](https://img.shields.io/badge/FastAPI-Async-009688?style=flat-square&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![MCP](https://img.shields.io/badge/MCP-Streamable_HTTP-6366F1?style=flat-square)](https://modelcontextprotocol.io/)

👉 **[点击直接体验企业级交互工作台（零 API 静态 Mock 引擎）](https://xigua454.github.io/#/talent-eval)**

---

## 一、业务痛点与系统目标

在中小企业的实际招聘流程中，HR 与用人经理普遍面临三类问题：
1. **筛查效率低**：候选人 PDF 简历格式分散，硬性条件（学历 / 年限 / 技能）与经验描述混杂，人工初筛通常耗时 **4–6 小时**；
2. **评估不可解释**：通用大模型直接打分容易产生幻觉、遗漏关键细节或跨版本引用错位；
3. **缺漏惩罚失真**：简历中「未写」或「前后冲突」的信息，直接打 0 分会扭曲候选人真实排序。

**智聘人才决策系统**将招聘筛选重构为**可审计、可恢复、可追溯**的工程流水线：单次初筛耗时降至 **30 分钟以内**（人工阅读量降低约 **70%**），并输出统一评分、推荐理由、风险项与可点击下钻的原文坐标证据。

---

## 二、系统架构与四存储职责分离

```mermaid
flowchart TB
    UI["React + TypeScript HR 决策工作台"] --> API["FastAPI 异步网关 & SSE"]
    API --> LG["LangGraph 决策主图 (State / Runtime Context 隔离)"]

    subgraph Data_Flow["解析与四存储职责分离"]
        MinIO["MinIO<br/>PDF 原件 & MinerU 解析产物"]
        PG["PostgreSQL<br/>结构化事实 / 文档版本 / 评测集"]
        Redis["Redis<br/>异步任务调度 & 三段幂等锁"]
        Milvus["Milvus<br/>仅承担向量召回 · 删档级联清理"]
    end

    subgraph Retrieval["复合检索引擎"]
        QP["Pydantic Query Plan<br/>(硬性条件 vs 语义描述)"]
        SQL["字段白名单 + SQLAlchemy<br/>参数化预筛 (模型不接触 SQL)"]
        RRF["Dense + BM25 双路召回<br/>RRF 融合 + Cross-Encoder 精排"]
    end

    subgraph MCP_Sec["MCP 只读安全边界"]
        MCP["MCP Streamable HTTP<br/>(get_jd / search / fetch_chunk)"]
        Audit["Token 鉴权 · 越权统一 404<br/>超时 / 重试 / 熔断 · 审计不落原文"]
    end

    API --> MinIO & PG & Redis
    LG --> QP --> SQL --> RRF
    RRF --> Milvus & PG
    LG --> MCP --> Audit
```

---

## 三、核心业务流程图（复合检索 + 并行 Subagent + 可信证据协议）

```mermaid
sequenceDiagram
    autonumber
    actor HR as HR / 用人经理
    participant Graph as LangGraph 决策主图
    participant Ret as 复合检索引擎
    participant Sub as 并行 Subagent (候选人 × 维度)
    participant Verifier as 后端可信证据定级器

    HR->>Graph: 提交 JD 与筛选需求
    Graph->>Ret: Pydantic Query Plan 拆分条件
    Ret->>Ret: 参数化 SQL 预筛 (空集直接早停)
    Ret->>Ret: Dense + BM25 双路召回 → RRF → Cross-Encoder 精排
    Ret-->>Graph: 返回 Top-K 候选人及文档版本指针
    Graph->>Graph: 按 JD 动态生成评估维度与权重

    par 候选人 × 维度并行取证 (Send)
        Graph->>Sub: 抽取事实与原文连续引用区间
        Note over Sub: 单分支超时/异常仅在分支内降级隔离
    end

    Sub-->>Verifier: 返回结构化事实与候选引用坐标
    Verifier->>Verifier: 原文连续匹配 + 版本二次鉴权 + 冲突/缺失判 null
    alt 存在模糊门槛需求
        Graph-->>HR: interrupt() 挂起 Checkpoint 等待澄清
        HR->>Graph: 确认口径并恢复局部重跑
    end
    Graph-->>HR: 输出排序榜单、风险项与可下钻原文报告
```

---

## 四、可信证据协议与关键工程取舍

| 工程问题 | 传统做法风险 | 本系统方案与取舍 |
| :--- | :--- | :--- |
| **Text-to-SQL 安全** | 模型直出 SQL 易注入或字段幻觉 | Pydantic Query Plan 拆分硬性条件 + 字段白名单 + SQLAlchemy 参数化生成，**模型全程不接触 SQL** |
| **评估模板僵化** | 固定模板无法适应不同岗位侧重点 | 依据用户需求或已确认 JD **动态生成评估维度与权重**，支持跨候选人横向对比 |
| **缺失/冲突打分失真** | 缺少证据直接打 0 分，拉低真实能力 | 实行**可信证据协议**：LLM 仅做事实抽取，后端程序定级；缺失与冲突统一记 `null`，区分「真实不匹配 / 证据不足 / 材料冲突」 |
| **多分支执行脆弱性** | 单一维度超时导致整个评估失败 | LangGraph `Send()` 并行派发 **候选人 × 维度 Subagent**，单分支失败在分支内隔离降级，结合 Checkpoint 支持局部重跑 |
| **MCP 工具权限越界** | 写操作暴露与越权枚举风险 | 工具收敛为只读能力；身份仅取自 Token；跨租户越权**统一返回 404**，审计日志严格脱敏不落原文 |

---

## 五、分层评测与 Golden Dataset 实测指标

在 **4 个岗位序列** 试点（服务 **16 名 HR 与用人经理**，累计处理 **1,200 余份** 候选人材料，完成 **280 余人次** 评估）以及 **320 条 Golden Dataset** 分层评测中：

| 评测维度 / 业务指标 | 实测结果 | 说明 |
| :--- | :---: | :--- |
| **候选人 Top-10 召回率** | **92.6%** | 复合检索（SQL 预筛 + Dense/BM25 + RRF + Cross-Encoder） |
| **硬性条件抽取准确率** | **94.2%** | Pydantic Query Plan 结构化条件拆解 |
| **推荐结论引用支持率** | **96.3%** | 可信证据协议程序二次鉴权（原文连续匹配 + 版本校验） |
| **权限边界与越权访问测试** | **100%** | 只读 MCP 工具 + Token 租户隔离（越权统一 404） |
| **单次人才初筛耗时** | **4-6h → ≤30min** | 人工材料阅读量降低约 **70%** |

---

## 六、技术栈清单

- **AI 编排与检索**：Python, LangGraph, LangChain, MCP Python SDK, MinerU, Milvus, DashScope Embedding
- **后端与存储**：FastAPI, SQLAlchemy, Pydantic, PostgreSQL, MinIO, Redis, Docker Compose
- **前端工作台**：React, TypeScript, Tailwind CSS
