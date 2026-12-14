# OpsQuery 运维数问平台（ChatBI for IT Ops）

> **面向 IT 运维与机房运营的自然语言问数平台**  
> 基于 **FastAPI + LangChain + Plan-and-Execute + Schema Linking + 指标知识库 RAG**，将运维人员的自然语言问题自动转换为带角色行级权限隔离的安全 SQL 并流式返回结果。

[![Online Demo](https://img.shields.io/badge/Online_Demo-GitHub_Pages-2563EB?style=for-the-badge)](https://xigua454.github.io/#/ops-query)
[![Python](https://img.shields.io/badge/Python-3.11+-3776AB?style=flat-square&logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-SSE_Streaming-009688?style=flat-square&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![LangChain](https://img.shields.io/badge/LangChain-Plan--and--Execute-1C3C3C?style=flat-square)](https://www.langchain.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Row--Level_RBAC-4169E1?style=flat-square&logo=postgresql&logoColor=white)](https://www.postgresql.org/)

👉 **[点击直接体验 OpsQuery 交互控制台（支持角色切换与 SQL 权限实时演示）](https://xigua454.github.io/#/ops-query)**

---

## 一、核心痛点与解决方案

在机房日常运维与故障复盘中，值班人员需要频繁查询“上周 P1 级故障分布”“在线率最低机房”“未闭环工单关联统计”等数据，但直接手写多表 JOIN SQL 门槛高、业务口径易混淆、且不同机房主管之间必须严格隔离数据权限。

**OpsQuery 运维数问平台**通过以下四大工程机制落地闭环：
1. **Schema Linking 字段语义匹配**：将工单表、设备表、故障记录表的结构与字段注释化入库，按问题语义精准召回表与列，显著缓解多表关联字段错配（多表关联准确率由 **54% 提升至 78%**）；
2. **指标知识库 RAG（混合召回）**：将 P1 故障口径、设备在线率公式、MTTA 算式、工单闭环判定条件结构化管理，通过向量 + 关键词混合召回注入计算口径；
3. **任务复杂度自适应路由（简单直出 vs 复杂 Plan-and-Execute）**：单表条件/公式问数走 **Direct Text2SQL 快路径**（低延迟直出）；多表关联或跨周期环比对比走基于 LangChain 的 **Plan-and-Execute 多步拆解**，逐个生成子查询并传递结构化中间结果表；
4. **SSE 流式响应与行级权限隔离**：按登录角色（全网运维总监 / 华北机房主管 / 华东机房值班长）动态向 SQL 注入机房/团队过滤谓词，并通过 Docker Compose 实现一键容器化交付。

---

## 二、系统架构图

```mermaid
flowchart TB
    User["运维人员 / 值班主管"] --> API["FastAPI 后端网关 (SSE 流式响应)"]
    API --> RBAC["角色行级权限鉴权<br/>(按机房 / 团队隔离数据范围)"]

    subgraph Engine["Text2SQL & 复杂度路由引擎 (LangChain)"]
        Router{"复杂度路由<br/>简单 vs 复杂"}
        Direct["Direct Text2SQL 快路径<br/>(单表聚合 / 公式指标)"]
        Planner["Plan-and-Execute 拆解器<br/>(多步子任务 + 结构化中间结果)"]
        Schema["Schema Linking 模块<br/>(表结构与字段注释化语义召回)"]
        MetricRAG["指标知识库 RAG<br/>(向量检索 + 关键词混合召回)"]
        SQLGen["只读 SQL 生成器 + 谓词注入"]
    end

    subgraph Storage["数据与知识存储层"]
        PG[("PostgreSQL<br/>incident_records / idc_devices / ops_work_orders")]
        Meta[("指标元数据 & Schema 注释库")]
    end

    API --> Router
    Router -- "简单任务" --> Direct --> Schema & MetricRAG
    Router -- "复杂任务" --> Planner --> Schema & MetricRAG
    Meta --> Schema & MetricRAG
    Schema & MetricRAG --> SQLGen
    RBAC --> SQLGen
    SQLGen --> PG
    PG --> API
```

---

## 三、问数执行时序图

```mermaid
sequenceDiagram
    autonumber
    actor Ops as 华北机房主管
    participant API as FastAPI (SSE)
    participant Plan as Plan-and-Execute
    participant Link as Schema Linking & 指标 RAG
    participant DB as PostgreSQL (只读库)

    Ops->>API: 提问“统计各机房 P1 故障与未闭环工单分布”
    API->>Plan: 传入问题与当前角色上下文 (idc_region='华北')
    Plan->>Link: 拆解为“P1 故障筛选 + 工单关联聚合”子任务
    Link-->>Plan: 召回 incident_records + ops_work_orders 及闭环公式
    Plan->>Plan: 生成带占位符 SQL 并强制注入 WHERE idc_region='华北'
    Plan->>DB: 执行只读聚合查询
    DB-->>API: 仅返回华北机房数据行
    API-->>Ops: SSE 流式输出结论 + 可追踪执行路径 + 图表
```

---

## 四、50 条自建样本评测结果

自建 **50 条** 运维问答评测样本，覆盖单表查询、多表关联、时间聚合与环比对比等核心场景：

| 评测指标 | 引入前基线 | 落地后实测 | 核心优化手段 |
| :--- | :---: | :---: | :--- |
| **SQL 可执行率** | — | **92%** | Schema Linking + 结构化中间结果约束 |
| **整体结果准确率** | — | **82%** | 指标知识库 RAG 统一业务口径 |
| **多表关联类问题准确率** | 54% | **78% (+24%)** | 表结构与字段注释化按语义精准召回 |
| **环境交付部署耗时** | 手工搭建 | **一键启动** | Docker Compose 容器化编排 |

---

## 五、技术栈

- **后端与编排**：Python, FastAPI (SSE), LangChain (Plan-and-Execute), Pydantic
- **检索与数据**：Schema Linking, 向量 + 关键词混合召回, PostgreSQL
- **交付与运维**：Docker, Docker Compose
