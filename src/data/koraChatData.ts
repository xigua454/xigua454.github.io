export type KoraRouteType = '规则客服流' | 'RAG 文档流';
export type IntentTier = '显式上下文 (pdf_source)' | '关键词命中' | 'LLM 意图识别';

export interface KnowledgeDoc {
  id: string;
  title: string;
  sourceType: 'PDF' | 'URL';
  md5: string;
  chunkCount: number;
  reusedCount: number;
  indexedAt: string;
}

export interface KoraEvidence {
  index: number;
  docTitle: string;
  page: number;
  vectorScore: number;
  rerankScore: number;
  quote: string;
}

export interface KoraMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  route?: KoraRouteType;
  intentTier?: IntentTier;
  latencySec?: number;
  rewrittenQuery?: string;
  evidences?: KoraEvidence[];
  extractedFacts?: { key: string; value: string }[];
}

export interface KoraQuickPrompt {
  id: string;
  label: string;
  prompt: string;
  badge: string;
}

export const INITIAL_KORA_DOCS: KnowledgeDoc[] = [
  {
    id: 'doc-return-policy',
    title: '2026_电商售后与退换货SOP.pdf',
    sourceType: 'PDF',
    md5: 'e91a4c8d03b7f210',
    chunkCount: 42,
    reusedCount: 2,
    indexedAt: '2026-12-10 14:20',
  },
  {
    id: 'doc-vip-rules',
    title: '会员权益与生鲜冷链赔付手册.pdf',
    sourceType: 'PDF',
    md5: '4f7b2a91c880d31e',
    chunkCount: 28,
    reusedCount: 1,
    indexedAt: '2026-12-11 09:45',
  },
  {
    id: 'doc-faq-url',
    title: 'https://help.example.com/shipping-sla',
    sourceType: 'URL',
    md5: 'a2c619fe7014b590',
    chunkCount: 19,
    reusedCount: 0,
    indexedAt: '2026-12-12 18:05',
  },
];

export const KORA_QUICK_PROMPTS: KoraQuickPrompt[] = [
  {
    id: 'qp-order',
    label: '查询订单与改地址（规则客服流）',
    prompt: '帮我查一下订单 ORD-20261214-8821 到哪了，顺便把收货地址改成北京市朝阳区望京SOHO T2',
    badge: '规则客服流',
  },
  {
    id: 'qp-fresh-rag',
    label: '生鲜破损退货时效（RAG 文档流）',
    prompt: '生鲜水果收到有磕碰烂果，它支持七天无理由退货吗？赔付标准怎么算？',
    badge: 'RAG + 指代消解',
  },
  {
    id: 'qp-invoice',
    label: '电子发票与运费险说明（RAG 文档流）',
    prompt: '退货产生的寄回运费谁承担？会员有免运费额度吗？',
    badge: 'RAG 文档流',
  },
  {
    id: 'qp-human',
    label: '加急人工复核投诉（规则客服流）',
    prompt: '我要投诉快递员未联系直接放驿站，需要转人工专员加急处理',
    badge: '规则客服流',
  },
];

export const INITIAL_KORA_MESSAGES: KoraMessage[] = [
  {
    id: 'msg-init-1',
    role: 'user',
    content: '帮我查一下订单 ORD-20261214-8821 的物流状态，我当前地址是北京市海淀区中关村大街1号。',
    timestamp: '23:10:04',
  },
  {
    id: 'msg-init-2',
    role: 'assistant',
    content:
      '已为您命中订单规则流查询：**ORD-20261214-8821** 当前处于「北京分拨中心 → 海淀营业部干线运输中」，预计明日上午 10:30 送达。您的联系地址（北京市海淀区中关村大街1号）已记录至核心事实记忆，后续对话无需重复提供。',
    timestamp: '23:10:05',
    route: '规则客服流',
    intentTier: '关键词命中',
    latencySec: 1.32,
    extractedFacts: [
      { key: '订单号', value: 'ORD-20261214-8821' },
      { key: '收货地址', value: '北京市海淀区中关村大街1号' },
    ],
  },
  {
    id: 'msg-init-3',
    role: 'user',
    content: '如果明天送到发现生鲜水果有腐烂，它能走七天无理由退货吗？',
    timestamp: '23:11:18',
  },
  {
    id: 'msg-init-4',
    role: 'assistant',
    content:
      '根据平台售后规范，**生鲜冷链商品不支持「七天无理由退货」**[1]，但若签收时存在腐烂或磕碰变质，您可在**签收后 24 小时内**上传开箱照片申请「坏果包赔 / 极速退款」，无需退回实物[2]。若您是黑钻会员，单笔理赔可享免审核极速到账[2]。',
    timestamp: '23:11:20',
    route: 'RAG 文档流',
    intentTier: 'LLM 意图识别',
    latencySec: 1.78,
    rewrittenQuery: '生鲜水果类商品签收后出现腐烂变质，是否适用七天无理由退货及具体赔付时效与规则',
    evidences: [
      {
        index: 1,
        docTitle: '2026_电商售后与退换货SOP.pdf',
        page: 3,
        vectorScore: 0.89,
        rerankScore: 0.96,
        quote:
          '第三章 第 3.2 条：鲜活易腐、生鲜冷链及定制类商品，除存在质量或腐损问题外，不适用“七天无理由退货”条款。',
      },
      {
        index: 2,
        docTitle: '会员权益与生鲜冷链赔付手册.pdf',
        page: 7,
        vectorScore: 0.86,
        rerankScore: 0.94,
        quote:
          '生鲜坏果包赔标准：签收 24 小时内提交含快递面单与坏果同框照片，按坏果比例赔付或全额极速退款，免寄回实物；黑钻会员 500 元内秒级到账。',
      },
    ],
    extractedFacts: [{ key: '关注品类', value: '生鲜冷链水果' }],
  },
];

export function simulateKoraReply(
  userText: string,
  pinnedDoc: KnowledgeDoc | null,
): Omit<KoraMessage, 'id' | 'role' | 'timestamp'> {
  const lower = userText.toLowerCase();

  // Extract order ID or address if present
  const orderMatch = userText.match(/ORD-\d{8}-\d{4}/i);
  const addrMatch = userText.match(/(北京市[^\s，,。]+)/);
  const extractedFacts: { key: string; value: string }[] = [];
  if (orderMatch) extractedFacts.push({ key: '订单号', value: orderMatch[0].toUpperCase() });
  if (addrMatch) extractedFacts.push({ key: '收货地址', value: addrMatch[1] });

  // Tier 1: Explicit pdf_source forces RAG track
  if (pinnedDoc) {
    return {
      content: `已依据您显式指定的知识文档 **《${pinnedDoc.title}》** 完成检索[1]：针对您咨询的「${userText.slice(0, 26)}」，文档明确规定按标准 SLA 与对应权限条款执行[2]。`,
      route: 'RAG 文档流',
      intentTier: '显式上下文 (pdf_source)',
      latencySec: 1.54,
      rewrittenQuery: `在文档《${pinnedDoc.title}》范围内检索：${userText}`,
      evidences: [
        {
          index: 1,
          docTitle: pinnedDoc.title,
          page: 2,
          vectorScore: 0.91,
          rerankScore: 0.97,
          quote: `【显式绑定文档召回】《${pinnedDoc.title}》核心规范：售后与服务请求需先校验订单状态，符合条件在 24 小时内完成响应处理。`,
        },
        {
          index: 2,
          docTitle: pinnedDoc.title,
          page: 5,
          vectorScore: 0.85,
          rerankScore: 0.91,
          quote: '所有解释与赔付均以当前生效版本文档条款为准，并保留原文页码供双方核对。',
        },
      ],
      extractedFacts,
    };
  }

  // Tier 2: Rule keyword hit -> Rule Customer Service track
  if (
    lower.includes('ord-') ||
    lower.includes('订单') ||
    lower.includes('地址') ||
    lower.includes('投诉') ||
    lower.includes('人工')
  ) {
    const isComplaint = lower.includes('投诉') || lower.includes('人工');
    return {
      content: isComplaint
        ? '已为您触发**规则客服流 · 加急人工转接**：系统已打包当前会话的核心订单号、收货地址与增量摘要推入专属客服队列（预计 30 秒内接入），您无需向人工客服重复说明背景。'
        : `已通过**规则客服流**更新您的服务状态：${
            orderMatch ? `订单 **${orderMatch[0].toUpperCase()}** ` : '当前关联订单 '
          }${addrMatch ? `的收货地址已登记变更为 **${addrMatch[1]}**` : '物流与配送节点状态正常'}，变更回执已同步至关键因素记忆。`,
      route: '规则客服流',
      intentTier: '关键词命中',
      latencySec: 1.36,
      extractedFacts,
    };
  }

  // Tier 3: LLM intent -> RAG Document track
  if (lower.includes('运费') || lower.includes('发票') || lower.includes('会员')) {
    return {
      content:
        '经知识文档检索，非质量原因退换货的基础寄回运费默认由买家承担或优先使用运费险抵扣[1]；若您为**平台 PLUS / 黑钻会员**，每月可享 **3 次上门取件免首重运费** 权益[2]。',
      route: 'RAG 文档流',
      intentTier: 'LLM 意图识别',
      latencySec: 1.92,
      rewrittenQuery: '退换货寄回运费承担方规则及付费会员免运费额度说明',
      evidences: [
        {
          index: 1,
          docTitle: 'https://help.example.com/shipping-sla',
          page: 1,
          vectorScore: 0.88,
          rerankScore: 0.95,
          quote:
            '质量问题或发错货退换运费由商家全额承担；七天无理由退货运费优先由订单附带运费险赔付，超出部分自理。',
        },
        {
          index: 2,
          docTitle: '会员权益与生鲜冷链赔付手册.pdf',
          page: 4,
          vectorScore: 0.84,
          rerankScore: 0.92,
          quote:
            'PLUS 及黑钻会员每月享有 3 张退换货免首重上门取件券（单次最高抵扣 12 元）。',
        },
      ],
      extractedFacts,
    };
  }

  // Default fresh/policy RAG reply
  return {
    content:
      '已自动完成查询改写与双阶段精排[1]：生鲜及易损品不支持七天无理由退货，但签收 24 小时内凭照片可享「坏果包赔 / 极速退款」[2]，且无需寄回原商品。',
    route: 'RAG 文档流',
    intentTier: 'LLM 意图识别',
    latencySec: 1.84,
    rewrittenQuery: `指代消解改写：${userText}（补全主语：生鲜冷链商品售后规则）`,
    evidences: [
      {
        index: 1,
        docTitle: '2026_电商售后与退换货SOP.pdf',
        page: 3,
        vectorScore: 0.87,
        rerankScore: 0.95,
        quote:
          '第三章 第 3.2 条：鲜活易腐、生鲜冷链及定制类商品，除存在质量或腐损问题外，不适用“七天无理由退货”条款。',
      },
      {
        index: 2,
        docTitle: '会员权益与生鲜冷链赔付手册.pdf',
        page: 7,
        vectorScore: 0.85,
        rerankScore: 0.93,
        quote:
          '生鲜坏果包赔标准：签收 24 小时内提交含快递面单与坏果同框照片，按坏果比例赔付或全额极速退款。',
      },
    ],
    extractedFacts,
  };
}
