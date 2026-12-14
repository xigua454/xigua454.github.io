# Hi, I'm xigua454 👋

**AI Agent 应用开发工程师 · 北京 · 计算机科学与技术（本科）**

专注于 **LangGraph 多智能体编排、可信 RAG 检索溯源、Text2SQL（Schema Linking）与企业级 Agent 工程化落地**，同时具备 Java 高并发后端（SpringBoot / MySQL MVCC / Redis 多级缓存）实战背景。

🌐 **可交互线上作品集（纯静态前端 Mock 引擎，零 API 依赖）**：[https://xigua454.github.io/](https://xigua454.github.io/)

---

## 🚀 核心项目矩阵（简历原型 × 在线工作台）

| 项目名称 | 核心定位 | 关键技术与实测指标 | 在线体验 / 仓库 |
| :--- | :--- | :--- | :--- |
| **智聘人才决策系统** | 多智能体招聘评估与可信证据核验台 | LangGraph 并行 Subagent & HITL Checkpoint · 复合检索 · 可信证据协议(`null` 隔离)<br/>320 条 Golden Dataset：Top-10 召回 **92.6%** · 引用支持率 **96.3%** · 越权拦截 **100%** | [▶ 在线工作台](https://xigua454.github.io/#/talent-eval) · [Repo](https://github.com/xigua454/talent-eval-agent) |
| **OpsQuery 运维数问平台** | IT 运维自然语言问数平台（ChatBI） | Plan-and-Execute · Schema Linking + 指标知识库 RAG · 角色行级权限隔离<br/>多表关联准确率 **54% → 78%** · 50 条自建样本 SQL 可执行率 **92%** | [▶ 在线工作台](https://xigua454.github.io/#/ops-query) · [Repo](https://github.com/xigua454/opsquery-chatbi) |
| **Kora 智能客户服务平台** | 电商客服 + 知识文档双路统一问答 | StateGraph 双路路由 · 查询改写 + 双阶段精排 · 三级记忆（12 轮增量摘要）<br/>单轮端到端延迟 **1.3 – 2.1s** · PDF MD5 索引复用 | [▶ 在线工作台](https://xigua454.github.io/#/kora-chat) · [Gitee](https://gitee.com/xigua454/lingyu-chat) |

---

## 🛠️ 技术栈概览

- **Agent 与协议**：LangGraph (`StateGraph`, `Send`, `Checkpoint`, `interrupt`), LangChain, Spring AI, MCP Streamable HTTP
- **检索与评测**：Milvus, Chroma, Qdrant, Dense + BM25 + RRF + Cross-Encoder, Text2SQL / Schema Linking, Golden Dataset / LLM-as-Judge
- **后端与基建**：Python (`FastAPI`, `SQLAlchemy`, `Pydantic`), Java (`SpringBoot 3`, `MyBatis-Plus/Flex`), `PostgreSQL`, `MySQL`, `Redis + Caffeine`, `MinIO`, `Docker Compose`

---

📫 **联系我**：可通过 GitHub Issues 或简历内预留方式联系（北京 · 一周内可到岗）
