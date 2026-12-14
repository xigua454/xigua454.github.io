# Kora 智能客户服务平台（Kora Customer Agent）

> **面向电商客服与知识文档问答的双路统一智能体平台**  
> 采用共享层、对话层、RAG 层与编排层四层架构，整合 **LangGraph StateGraph 双路编排、查询改写 + 双阶段精排溯源、与三级记忆上下文控制**，单轮端到端延迟稳定在 **1.3–2.1 秒**。

[![Online Demo](https://img.shields.io/badge/Online_Demo-GitHub_Pages-2563EB?style=for-the-badge)](https://xigua454.github.io/#/kora-chat)
[![Python](https://img.shields.io/badge/Python-3.11+-3776AB?style=flat-square&logo=python&logoColor=white)](https://www.python.org/)
[![LangGraph](https://img.shields.io/badge/LangGraph-StateGraph-10B981?style=flat-square)](https://github.com/langchain-ai/langgraph)
[![Milvus](https://img.shields.io/badge/Milvus-Chroma-00A1EA?style=flat-square)](https://milvus.io/)

👉 **[点击直接体验 Kora 双路工作台（支持点击引用溯源、MD5 复用与三级记忆监控）](https://xigua454.github.io/#/kora-chat)**

---

## 一、核心痛点与系统亮点

传统电商客服系统往往存在**规则客服对话与知识文档检索割裂**、**多轮对话容易遗忘订单号或上下文溢出**、**RAG 回答缺少原文依据导致幻觉难核验**三大痛点。

**Kora 智能客户服务平台**完成了 4 层架构与 20 余个核心模块搭建：
1. **双路统一 LangGraph 编排**：将规则化客服对话与 RAG 文档问答收敛到同一张 `StateGraph`，通过三级意图判定（`显式上下文 pdf_source → 关键词命中 → LLM 意图`）经 `conditional_edges` 动态分流；
2. **双阶段检索与可溯源 Evidence**：查询改写阶段做指代消解；向量库余弦召回 Top-10 后由 LLM 批量打分精排 Top-4，输出带原文片段、页码与双阶段检索分数的 `evidence` 证据列表；
3. **三级记忆上下文控制**：拆分「关键因素（订单号/地址）→ 增量摘要（每 12 条消息触发合并）→ 近期消息」三层结构，按固定顺序组装 LLM 上下文；
4. **PDF / URL 双来源与 MD5 索引复用**：支持本地 PDF（PyMuPDF）与 URL 文档接入，基于文件 MD5 实现同一文档二次提问免重建。

---

## 二、四层架构与 LangGraph 状态流转图

```mermaid
flowchart TB
    subgraph Shared["共享层 (Shared Layer)"]
        Schema["统一请求 / 响应协议"]
        LLMFactory["LLM 工厂 & DashScope 配置"]
    end

    subgraph Orchestration["编排层 (LangGraph StateGraph)"]
        Intent["三级意图识别节点<br/>(pdf_source → 关键词 → LLM)"]
        Router{"conditional_edges<br/>双路动态路由"}
        RuleNode["规则客服对话节点<br/>(单节点异常降级)"]
        RAGNode["RAG 文档处理节点<br/>(单节点异常降级)"]
    end

    subgraph Memory["对话层 (三级记忆管理)"]
        Fact["1. 关键因素层 (订单号 / 地址)"]
        Summary["2. 增量摘要层 (每 12 条触发合并)"]
        Recent["3. 近期消息窗口"]
    end

    subgraph RAG["RAG 检索层"]
        Ingest["PDF(PyMuPDF) / URL → MD5 去重 → 切分 → Embedding"]
        Recall["指代消解改写 → Milvus/Chroma Top-10 → LLM 精排 Top-4"]
        Evidence["结构化 Evidence (原文 / 页码 / 双阶段分数)"]
    end

    Shared --> Orchestration
    Intent --> Router
    Router -- "规则客服流" --> RuleNode
    Router -- "RAG 文档流" --> RAGNode
    RAGNode --> Recall --> Evidence
    Ingest --> Recall
    Memory --> RuleNode & RAGNode
```

---

## 三、双阶段检索与三级记忆时序

```mermaid
sequenceDiagram
    autonumber
    actor User as 电商用户
    participant Graph as LangGraph StateGraph
    participant Mem as 三级记忆管理器
    participant RAG as 查询改写 & 双阶段精排

    User->>Graph: “生鲜收到腐烂，它能七天无理由退吗？”
    Graph->>Mem: 读取关键事实(订单/地址) + 历史增量摘要
    Graph->>Graph: 三级意图判定 → 命中 RAG 文档流
    Graph->>RAG: 指代消解改写（“它” → “生鲜水果”）
    RAG->>RAG: 余弦召回 Top-10 → 长度/去重过滤 → LLM 批量精排 Top-4
    RAG-->>Graph: 返回 Top-4 上下文 + 结构化 Evidence (原文/页码/分数)
    Graph-->>User: 带 [1][2] 引用角标回答 (端到端 1.3–2.1s)
    opt 消息累计达到第 12 条
        Mem->>Mem: 触发增量摘要合并，压缩历史窗口防止溢出
    end
```

---

## 四、性能与工程实测指标

| 关键指标 | 实测表现 | 实现机制 |
| :--- | :---: | :--- |
| **单轮端到端问答延迟** | **1.3 – 2.1 秒** | 含查询改写、向量召回、LLM 精排与答案生成 |
| **知识文档二次提问** | **免重建直接复用** | 基于文件 MD5 标识对同文档去重与索引复用 |
| **核心模块与分层** | **4 层 / 20+ 模块** | 共享层 / 对话层 / RAG 层 / LangGraph 编排层完全解耦 |
| **多轮实体一致性** | **不丢失订单/地址** | 关键因素层 + 每 12 条消息触发增量摘要 |

---

## 五、技术栈

- **编排与模型**：Python, LangGraph (`StateGraph`, `conditional_edges`), LangChain, DashScope (通义千问 & Embedding)
- **检索与解析**：Milvus, Chroma, PyMuPDF, 双阶段 LLM 精排
