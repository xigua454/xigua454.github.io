import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Database,
  Eye,
  FileText,
  FileUp,
  Filter,
  GitMerge,
  Info,
  Layers,
  Loader2,
  Lock,
  Play,
  RotateCcw,
  Scale,
  Search,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import {
  CANDIDATES,
  JOB_DESCRIPTIONS,
  LANGGRAPH_TRACE_STEPS,
  MCP_AUDIT_LOGS,
  computeWeightedScore,
  type CandidateBadge,
  type CandidateProfile,
  type DimensionEval,
  type DimensionStatus,
  type EducationLevel,
} from '../data/talentEvalData';
import { ResumeUploadModal } from '../components/ResumeUploadModal';
import { SimulatedPdfModal } from '../components/SimulatedPdfModal';

const EDU_RANK: Record<EducationLevel, number> = {
  大专: 1,
  本科: 2,
  硕士: 3,
};

function badgeClass(badge: CandidateBadge): string {
  switch (badge) {
    case '强推荐':
      return 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200';
    case '重点复核':
      return 'bg-blue-50 text-blue-700 ring-1 ring-blue-200';
    case '证据不足(null)':
      return 'bg-amber-50 text-amber-700 ring-1 ring-amber-200';
    case '材料冲突(null)':
      return 'bg-rose-50 text-rose-700 ring-1 ring-rose-200';
    case '硬性不匹配':
      return 'bg-slate-100 text-slate-600 ring-1 ring-slate-200';
  }
}

function dimStatusMeta(status: DimensionStatus): { label: string; cls: string } {
  switch (status) {
    case 'matched':
      return { label: '原文已核验', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
    case 'missing_evidence':
      return { label: '证据不足 · 记 null', cls: 'bg-amber-50 text-amber-700 border-amber-200' };
    case 'conflict':
      return { label: '材料冲突 · 记 null', cls: 'bg-rose-50 text-rose-700 border-rose-200' };
    case 'mismatch':
      return { label: '经验不匹配', cls: 'bg-slate-100 text-slate-600 border-slate-200' };
  }
}

export const TalentEvalWorkbench: React.FC = () => {
  const [selectedJdId, setSelectedJdId] = useState<string>(JOB_DESCRIPTIONS[0].id);
  const currentJd = useMemo(
    () => JOB_DESCRIPTIONS.find((j) => j.id === selectedJdId) ?? JOB_DESCRIPTIONS[0],
    [selectedJdId],
  );

  // Mobile 3-Tab state (default to candidate list on mobile first screen)
  const [mobileTab, setMobileTab] = useState<'config' | 'list' | 'report'>('list');

  // Natural language HR query & live LangGraph execution flow
  const [hrQueryInput, setHrQueryInput] = useState<string>(
    '找北京 2 年以上熟悉 Python、LangGraph、RAG 的 AI Agent 后端工程师',
  );
  const [evalStage, setEvalStage] = useState<'done' | 'running' | 'hitl_paused'>('done');
  const [activeRunNodeIdx, setActiveRunNodeIdx] = useState<number>(4);
  const [queryHitlOpen, setQueryHitlOpen] = useState<boolean>(false);
  const [clarifyJdId, setClarifyJdId] = useState<string>(JOB_DESCRIPTIONS[0].id);
  const [clarifyYears, setClarifyYears] = useState<number>(2);
  const [clarifySkills, setClarifySkills] = useState<string[]>(['Python', 'LangGraph', 'RAG']);

  // Candidate pool (supports local upload & cascade delete)
  const [candidates, setCandidates] = useState<CandidateProfile[]>(CANDIDATES);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [pdfPreviewOpen, setPdfPreviewOpen] = useState(false);

  // Hard filter state
  const [minEdu, setMinEdu] = useState<'全部' | EducationLevel>('本科');
  const [minYears, setMinYears] = useState<number>(2);
  const [requiredSkills, setRequiredSkills] = useState<string[]>(currentJd.requiredSkills);
  const [onlyShowPassed, setOnlyShowPassed] = useState<boolean>(true);
  const [showPipelinePopover, setShowPipelinePopover] = useState(false);

  // Dynamic dimension weights
  const [weights, setWeights] = useState<Record<string, number>>(() =>
    Object.fromEntries(currentJd.dimensions.map((d) => [d.id, d.defaultWeight])),
  );

  // Candidate selection & evidence focus
  const [selectedCandId, setSelectedCandId] = useState<string>(CANDIDATES[0].id);
  const [rightTab, setRightTab] = useState<'evidence' | 'mcp'>('evidence');
  const [activeChunkId, setActiveChunkId] = useState<string | null>(null);
  const [flashChunkId, setFlashChunkId] = useState<string | null>(null);
  const chunkRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // Trace drawer state
  const [traceOpen, setTraceOpen] = useState(false);
  const [traceRunning, setTraceRunning] = useState(false);
  const [visibleTraceCount, setVisibleTraceCount] = useState(0);

  // HITL Checkpoint modal & overrides
  const [hitlOpen, setHitlOpen] = useState(false);
  const [hitlResuming, setHitlResuming] = useState(false);
  const [hitlSelectedOpt, setHitlSelectedOpt] = useState<string>(
    currentJd.hitlScenario.options[0].id,
  );
  const [hitlOverrides, setHitlOverrides] = useState<
    Record<string, { score: number; badge: CandidateBadge; ruleLabel: string }>
  >({});

  // HITL Null-dimension supplement modal
  const [dimOverrides, setDimOverrides] = useState<
    Record<string, { score: number | null; status: DimensionStatus; summary: string; hrNote: string }>
  >({});
  const [nullModalTarget, setNullModalTarget] = useState<{
    candidateId: string;
    candidateName: string;
    dimEval: DimensionEval;
    dimName: string;
  } | null>(null);
  const [nullRuling, setNullRuling] = useState<'supplement' | 'confirm_conflict'>('supplement');
  const [nullScoreInput, setNullScoreInput] = useState<number>(82);
  const [nullNoteInput, setNullNoteInput] = useState<string>('');

  // Close-score tie-breaker HITL modal
  const [tieBreakerModalOpen, setTieBreakerModalOpen] = useState(false);
  const [tieWinnerId, setTieWinnerId] = useState<string>('');
  const [tieReasonInput, setTieReasonInput] = useState<string>('');
  const [tieBreakerChoices, setTieBreakerChoices] = useState<
    Record<string, { winnerId: string; reason: string }>
  >({});

  // Toast feedback
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMsg(msg);
  };

  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(null), 3200);
    return () => clearTimeout(t);
  }, [toastMsg]);

  // Reset per-JD state cleanly when switching JD
  const handleSelectJd = (jdId: string) => {
    const nextJd = JOB_DESCRIPTIONS.find((j) => j.id === jdId) ?? JOB_DESCRIPTIONS[0];
    setSelectedJdId(jdId);
    setMinEdu(nextJd.minEducation);
    setMinYears(nextJd.minYears);
    setRequiredSkills(nextJd.requiredSkills);
    setWeights(Object.fromEntries(nextJd.dimensions.map((d) => [d.id, d.defaultWeight])));
    setHitlSelectedOpt(nextJd.hitlScenario.options[0].id);
    setHitlOverrides({});
    setActiveChunkId(null);
  };

  // Toggle skill tag
  const toggleSkill = (skill: string) => {
    const enabling = !requiredSkills.includes(skill);
    const nextSkills = enabling
      ? [...requiredSkills, skill]
      : requiredSkills.filter((s) => s !== skill);
    setRequiredSkills(nextSkills);
    const hitCount = candidates.filter((c) => {
      const eduOk = minEdu === '全部' || EDU_RANK[c.education] >= EDU_RANK[minEdu];
      const yearsOk = c.years >= minYears;
      return eduOk && yearsOk && nextSkills.every((sk) => c.skills.includes(sk));
    }).length;
    showToast(
      enabling
        ? `已设为必选技能「${skill}」（当前通过 SQL 预筛 ${hitCount} 人）`
        : `已取消必选技能「${skill}」（当前通过 SQL 预筛 ${hitCount} 人）`,
    );
  };

  const resetHardFilters = () => {
    setMinEdu(currentJd.minEducation);
    setMinYears(currentJd.minYears);
    setRequiredSkills(currentJd.requiredSkills);
    setOnlyShowPassed(true);
    showToast('已重置硬性预筛条件');
  };

  const resetWeights = () => {
    setWeights(Object.fromEntries(currentJd.dimensions.map((d) => [d.id, d.defaultWeight])));
    showToast('已重置当前 JD 动态维度默认权重');
  };

  const totalWeight = useMemo(
    () => currentJd.dimensions.reduce((acc, d) => acc + (weights[d.id] ?? 0), 0),
    [currentJd, weights],
  );

  const isWeightsCustomized = useMemo(
    () => currentJd.dimensions.some((d) => (weights[d.id] ?? d.defaultWeight) !== d.defaultWeight),
    [currentJd, weights],
  );

  const defaultWeightsMap = useMemo(
    () => Object.fromEntries(currentJd.dimensions.map((d) => [d.id, d.defaultWeight])),
    [currentJd],
  );

  // Compute filtered & ranked candidates
  const rankedCandidates = useMemo(() => {
    const tieChoice = tieBreakerChoices[currentJd.id];

    return candidates.map((cand) => {
      const evalData = cand.byJd[currentJd.id];
      const override = hitlOverrides[`${currentJd.id}:${cand.id}`];

      // Merge any inline HITL dimension overrides
      const mergedDimensions = evalData.dimensions.map((d) => {
        const dOv = dimOverrides[`${currentJd.id}:${cand.id}:${d.dimensionId}`];
        if (!dOv) return d;
        return {
          ...d,
          status: dOv.status,
          score: dOv.score,
          summary: dOv.summary,
          riskNote: dOv.hrNote,
        };
      });

      const eduOk = minEdu === '全部' || EDU_RANK[cand.education] >= EDU_RANK[minEdu];
      const yearsOk =
        cand.years >= minYears ||
        (override !== undefined && override.badge !== '硬性不匹配');
      const skillsOk = requiredSkills.every((sk) => cand.skills.includes(sk));
      const passesHardFilter = eduOk && yearsOk && skillsOk;

      const { weightedScore, hasNullDimension, nullCount } = computeWeightedScore(
        mergedDimensions,
        weights,
      );
      const { weightedScore: defaultWeightedScore } = computeWeightedScore(
        mergedDimensions,
        defaultWeightsMap,
      );

      const finalScore = override ? override.score : weightedScore;
      const weightDelta = override ? 0 : weightedScore - defaultWeightedScore;
      const promotedBadge: CandidateBadge = weightedScore >= 85 ? '强推荐' : '重点复核';
      const hasDimOverride = mergedDimensions.some(
        (d) => dimOverrides[`${currentJd.id}:${cand.id}:${d.dimensionId}`] !== undefined,
      );

      const finalBadge: CandidateBadge = override
        ? override.badge
        : !passesHardFilter
          ? '硬性不匹配'
          : !hasNullDimension && hasDimOverride
            ? promotedBadge
            : evalData.badge === '硬性不匹配'
              ? promotedBadge
              : evalData.badge;

      const isTieWinner = tieChoice?.winnerId === cand.id;

      return {
        candidate: cand,
        evalData: { ...evalData, dimensions: mergedDimensions },
        passesHardFilter,
        finalScore,
        weightDelta,
        finalBadge,
        hasNullDimension,
        nullCount,
        hitlRuleLabel: override?.ruleLabel,
        isTieWinner,
        tieReason: isTieWinner ? tieChoice.reason : undefined,
      };
    }).sort((a, b) => {
      if (a.passesHardFilter !== b.passesHardFilter) {
        return a.passesHardFilter ? -1 : 1;
      }
      if (a.isTieWinner !== b.isTieWinner && Math.abs(a.finalScore - b.finalScore) <= 4) {
        return a.isTieWinner ? -1 : 1;
      }
      return b.finalScore - a.finalScore;
    });
  }, [
    candidates,
    currentJd.id,
    defaultWeightsMap,
    dimOverrides,
    minEdu,
    minYears,
    requiredSkills,
    tieBreakerChoices,
    weights,
    hitlOverrides,
  ]);

  const prefilterCount = useMemo(
    () => rankedCandidates.filter((r) => r.passesHardFilter).length,
    [rankedCandidates],
  );

  const displayedCandidates = useMemo(
    () => (onlyShowPassed ? rankedCandidates.filter((r) => r.passesHardFilter) : rankedCandidates),
    [onlyShowPassed, rankedCandidates],
  );

  // Detect adjacent close-score pair (gap <= 3) to trigger HITL tie-breaker prompt
  const closeScorePair = useMemo(() => {
    if (tieBreakerChoices[currentJd.id]) return null;
    for (let i = 0; i < displayedCandidates.length - 1; i++) {
      const a = displayedCandidates[i];
      const b = displayedCandidates[i + 1];
      if (a.passesHardFilter && b.passesHardFilter && Math.abs(a.finalScore - b.finalScore) <= 3) {
        return { first: a, second: b, diff: Math.abs(a.finalScore - b.finalScore) };
      }
    }
    return null;
  }, [currentJd.id, displayedCandidates, tieBreakerChoices]);

  const selectedRow = useMemo(
    () =>
      displayedCandidates.find((r) => r.candidate.id === selectedCandId) ??
      displayedCandidates[0] ??
      null,
    [displayedCandidates, selectedCandId],
  );

  const selectedCandidate: CandidateProfile | null = selectedRow?.candidate ?? null;

  // Scroll & flash PDF chunk when clicking an evidence badge
  const handleLocateEvidence = (chunkId: string) => {
    setRightTab('evidence');
    setActiveChunkId(chunkId);
    setFlashChunkId(chunkId);
    setTimeout(() => {
      const el = chunkRefs.current[chunkId];
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 60);
    setTimeout(() => {
      setFlashChunkId((curr) => (curr === chunkId ? null : curr));
    }, 2400);
  };

  // Run LangGraph animated trace
  const runLangGraphTrace = () => {
    setTraceOpen(true);
    setTraceRunning(true);
    setVisibleTraceCount(1);
  };

  useEffect(() => {
    if (!traceRunning) return;
    if (visibleTraceCount >= LANGGRAPH_TRACE_STEPS.length) {
      setTraceRunning(false);
      showToast('LangGraph 决策主图执行完成：单分支降级已安全隔离');
      return;
    }
    const timer = setTimeout(() => {
      setVisibleTraceCount((c) => c + 1);
    }, 420);
    return () => clearTimeout(timer);
  }, [traceRunning, visibleTraceCount]);

  // Apply HITL Checkpoint clarification
  const handleConfirmHitl = () => {
    const opt = currentJd.hitlScenario.options.find((o) => o.id === hitlSelectedOpt);
    if (!opt) return;
    setHitlResuming(true);
    setTimeout(() => {
      setHitlResuming(false);
      setHitlOpen(false);
      setHitlOverrides((prev) => ({
        ...prev,
        [`${currentJd.id}:${opt.affectedCandidateId}`]: {
          score: opt.newScore,
          badge: opt.newBadge,
          ruleLabel: opt.label,
        },
      }));
      setSelectedCandId(opt.affectedCandidateId);
      showToast(`Checkpoint 恢复完成：${opt.ruleImpact}`);
    }, 520);
  };

  // Inline HITL null-dimension supplement confirm
  const openNullModal = (candidateId: string, candidateName: string, dimEval: DimensionEval, dimName: string) => {
    setNullModalTarget({ candidateId, candidateName, dimEval, dimName });
    setNullRuling('supplement');
    setNullScoreInput(82);
    setNullNoteInput(
      dimEval.status === 'conflict'
        ? '经电话核验候选人社保与项目起止时间，实际连续研发年限已核实确认。'
        : '经一面追问补充，候选人已提供线上评测集与回归验收记录。',
    );
  };

  const handleConfirmNullSupplement = () => {
    if (!nullModalTarget) return;
    const key = `${currentJd.id}:${nullModalTarget.candidateId}:${nullModalTarget.dimEval.dimensionId}`;
    const isSupplement = nullRuling === 'supplement';
    const noteText = nullNoteInput.trim() || 'HR 人工核验已确认';

    setDimOverrides((prev) => ({
      ...prev,
      [key]: {
        score: isSupplement ? nullScoreInput : 65,
        status: isSupplement ? 'matched' : 'mismatch',
        summary: `[HITL 人工补充核验] ${noteText}`,
        hrNote: isSupplement
          ? `Checkpoint 已持久化人工补充证据（赋值 ${nullScoreInput} 分）`
          : `经 HR 核实材料冲突/不足，人工降权赋值 65 分`,
      },
    }));
    showToast(
      `HITL 核验完成：已更新「${nullModalTarget.candidateName} · ${nullModalTarget.dimName}」并局部重算总分`,
    );
    setNullModalTarget(null);
  };

  // Close-score tie-breaker confirm
  const openTieBreakerModal = () => {
    if (!closeScorePair) return;
    setTieWinnerId(closeScorePair.first.candidate.id);
    setTieReasonInput('在 LangGraph 并行取证与可信证据完整度上更具生产深度');
    setTieBreakerModalOpen(true);
  };

  const handleConfirmTieBreaker = () => {
    if (!tieWinnerId) return;
    const winner = candidates.find((c) => c.id === tieWinnerId);
    setTieBreakerChoices((prev) => ({
      ...prev,
      [currentJd.id]: {
        winnerId: tieWinnerId,
        reason: tieReasonInput.trim() || 'HR 综合评估择优胜出',
      },
    }));
    setSelectedCandId(tieWinnerId);
    setTieBreakerModalOpen(false);
    showToast(`HITL 择优完成：已将「${winner?.name ?? ''}」置为当前序列优先候选人`);
  };

  const KNOWN_SKILLS = ['Python', 'LangGraph', 'RAG', 'FastAPI', 'Java', 'SpringBoot', 'MySQL', 'Redis'];

  const isQueryAmbiguous = (text: string): boolean => {
    const hasYears = /\d+\s*年/.test(text);
    const matchedSkills = KNOWN_SKILLS.filter((sk) => text.toLowerCase().includes(sk.toLowerCase()));
    return !hasYears && matchedSkills.length < 2;
  };

  const finishLangGraphStages = (toastText: string) => {
    setEvalStage('running');
    setActiveRunNodeIdx(1);
    setTimeout(() => setActiveRunNodeIdx(2), 260);
    setTimeout(() => setActiveRunNodeIdx(3), 520);
    setTimeout(() => setActiveRunNodeIdx(4), 780);
    setTimeout(() => {
      setEvalStage('done');
      showToast(toastText);
    }, 980);
  };

  const handleStartEvalFromQuery = (overrideText?: string) => {
    const q = (overrideText ?? hrQueryInput).trim();
    if (!q) return;
    if (overrideText !== undefined) {
      setHrQueryInput(overrideText);
    }

    setEvalStage('running');
    setActiveRunNodeIdx(0);

    setTimeout(() => {
      if (isQueryAmbiguous(q)) {
        const guessJava = q.toLowerCase().includes('java');
        const targetJd = guessJava ? JOB_DESCRIPTIONS[1] : JOB_DESCRIPTIONS[0];
        setClarifyJdId(targetJd.id);
        setClarifyYears(targetJd.minYears);
        setClarifySkills(targetJd.requiredSkills);
        setEvalStage('hitl_paused');
        setQueryHitlOpen(true);
        return;
      }

      const isJavaQuery = q.toLowerCase().includes('java') || q.toLowerCase().includes('springboot');
      const targetJd = isJavaQuery ? JOB_DESCRIPTIONS[1] : JOB_DESCRIPTIONS[0];
      const yearsMatch = q.match(/(\d+)\s*年/);
      const parsedYears = yearsMatch ? Number(yearsMatch[1]) : targetJd.minYears;
      const parsedSkills = KNOWN_SKILLS.filter((sk) => q.toLowerCase().includes(sk.toLowerCase()));

      setSelectedJdId(targetJd.id);
      setMinEdu(q.includes('硕士') ? '硕士' : targetJd.minEducation);
      setMinYears(parsedYears);
      setRequiredSkills(parsedSkills.length > 0 ? parsedSkills : targetJd.requiredSkills);
      setWeights(Object.fromEntries(targetJd.dimensions.map((d) => [d.id, d.defaultWeight])));
      setOnlyShowPassed(true);

      finishLangGraphStages(
        `LangGraph 评估完成：已按「${q.slice(0, 18)}...」自动拆解条件并生成排序榜单`,
      );
    }, 340);
  };

  const handleConfirmQueryClarification = () => {
    const targetJd = JOB_DESCRIPTIONS.find((j) => j.id === clarifyJdId) ?? JOB_DESCRIPTIONS[0];
    setQueryHitlOpen(false);
    setSelectedJdId(targetJd.id);
    setMinEdu(targetJd.minEducation);
    setMinYears(clarifyYears);
    setRequiredSkills(clarifySkills);
    setWeights(Object.fromEntries(targetJd.dimensions.map((d) => [d.id, d.defaultWeight])));
    setOnlyShowPassed(true);
    finishLangGraphStages('Checkpoint 恢复完成：已按 HITL 澄清口径完成 LangGraph 并行评估');
  };

  // Candidate upload & cascade vector delete
  const handleCandidateAdded = (newCand: CandidateProfile) => {
    setCandidates((prev) => [newCand, ...prev]);
    setSelectedCandId(newCand.id);
    setActiveChunkId(newCand.resumeDoc.pages[0]?.chunks[0]?.chunkId ?? null);
    showToast(`「${newCand.name}」已完成 MinIO/PostgreSQL/Milvus 三段幂等入库并加入榜单`);
  };

  const handleDeleteCandidate = (cand: CandidateProfile) => {
    if (candidates.length <= 1) {
      showToast('至少保留 1 份候选人档案用于演示');
      return;
    }
    setCandidates((prev) => prev.filter((c) => c.id !== cand.id));
    showToast(`已删除「${cand.name}」档案并级联清理 Milvus 向量索引`);
  };

  // Copy Markdown evaluation report
  const handleCopyMarkdownReport = async () => {
    if (!selectedRow) return;
    const { candidate, evalData, finalScore, finalBadge } = selectedRow;
    const lines = [
      `# 智聘人才决策评估报告 · ${candidate.name}`,
      `- **投递岗位**：${currentJd.title}`,
      `- **综合结论**：${finalBadge}（加权匹配分：${finalScore} / 置信度：${Math.round(evalData.overallConfidence * 100)}%）`,
      `- **文档版本**：${candidate.resumeDoc.docVersion} · ${candidate.resumeDoc.minioKey}`,
      '',
      `## 推荐理由`,
      evalData.recommendation,
      '',
      `## 分维度评估与原文溯源`,
      ...evalData.dimensions.map((d) => {
        const def = currentJd.dimensions.find((x) => x.id === d.dimensionId);
        const scoreStr = d.score === null ? 'null（缺失/冲突保护）' : `${d.score} 分`;
        const refs = d.evidenceRefs.map((r) => `[P${r.page}·${r.chunkId}]`).join(' ') || '无直接原文';
        return `- **${def?.name ?? d.dimensionId}**：${scoreStr} | ${d.summary} （证据：${refs}）`;
      }),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      showToast(`已复制 ${candidate.name} 的可溯源 Markdown 评估报告`);
    } catch {
      showToast(`已生成 ${candidate.name} 的 Markdown 评估报告（当前浏览器限制剪贴板写入）`);
    }
  };

  const availableSkillPool = useMemo(() => {
    const base = new Set<string>(currentJd.requiredSkills);
    ['Python', 'LangGraph', 'RAG', 'FastAPI', 'Java', 'SpringBoot', 'MySQL', 'Redis'].forEach((s) =>
      base.add(s),
    );
    return Array.from(base);
  }, [currentJd]);

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6">
      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed right-5 bottom-5 z-50 flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Mobile Sticky 3-Tab Capsule Bar */}
      <div className="sticky top-[92px] z-30 -mx-4 mb-3 border-b border-slate-200/80 bg-[#F8FAFC]/95 px-4 py-2 backdrop-blur-sm lg:hidden">
        <div className="grid grid-cols-3 gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
          {(
            [
              { id: 'config', label: '条件与权重' },
              { id: 'list', label: `候选人列表 (${displayedCandidates.length})` },
              { id: 'report', label: '评估报告' },
            ] as const
          ).map((t) => {
            const active = mobileTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setMobileTab(t.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className={`min-h-[38px] rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Step 1-2: Natural Language HR Search & Live LangGraph Pipeline Strip */}
      <section
        className={`mb-4 rounded-xl border border-blue-200 bg-white p-4 shadow-xs ${
          mobileTab === 'list' ? 'block' : 'hidden lg:block'
        }`}
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-2 py-0.5 font-mono text-[11px] font-semibold text-white">
              Agent 入口
            </span>
            <span className="font-semibold text-slate-900">
              自然语言找人 → Query Plan 拆解 → 模糊自动触发 HITL → LangGraph 评估出榜
            </span>
          </div>
          <span className="font-mono text-[11px] text-slate-500">
            当前简历池：{candidates.length} 份已索引（可随时点击下方上传新简历）
          </span>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleStartEvalFromQuery();
          }}
          className="mt-3 flex flex-col gap-2 sm:flex-row"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={hrQueryInput}
              onChange={(e) => setHrQueryInput(e.target.value)}
              placeholder="输入招聘需求，例如：找北京 3 年以上熟悉 Python、LangGraph 和 RAG 的后端（模糊输入自动触发 HITL 澄清）"
              className="w-full rounded-lg border border-slate-200 bg-slate-50/70 py-2 pr-3 pl-9 text-xs text-slate-900 outline-none focus:border-blue-500 focus:bg-white"
            />
          </div>
          <button
            type="submit"
            disabled={evalStage === 'running'}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-blue-700 disabled:opacity-60"
          >
            {evalStage === 'running' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
            <span>{evalStage === 'running' ? 'LangGraph 执行中...' : '启动 LangGraph 评估'}</span>
          </button>
        </form>

        <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px]">
          <span className="text-slate-400">快捷场景：</span>
          <button
            type="button"
            onClick={() =>
              handleStartEvalFromQuery(
                '找北京 2 年以上熟悉 Python、LangGraph、RAG 的 AI Agent 后端工程师',
              )
            }
            className="rounded-full border border-emerald-200 bg-emerald-50/70 px-2.5 py-0.5 font-medium text-emerald-800 hover:bg-emerald-100"
          >
            🟢 清晰需求示例
          </button>
          <button
            type="button"
            onClick={() =>
              handleStartEvalFromQuery('帮我找一个靠谱的 AI 后端工程师，能扛事就行')
            }
            className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 font-semibold text-amber-800 hover:bg-amber-100"
          >
            🟡 模糊需求示例（自动触发 HITL）
          </button>
          <button
            type="button"
            onClick={() =>
              handleStartEvalFromQuery(
                '找北京 3 年以上熟悉 Java、SpringBoot、MySQL 高并发的后端工程师',
              )
            }
            className="rounded-full border border-blue-200 bg-blue-50/70 px-2.5 py-0.5 font-medium text-blue-800 hover:bg-blue-100"
          >
            🔵 Java 高并发岗位
          </button>
        </div>

        {/* Live Inline Execution Progress Bar */}
        {evalStage !== 'done' && (
          <div className="mt-3 rounded-lg border border-blue-200 bg-blue-50/50 p-3">
            <div className="mb-2 flex items-center justify-between text-xs font-semibold">
              <span className="text-blue-900">
                {evalStage === 'hitl_paused'
                  ? '⏸ LangGraph 已在 Checkpoint 挂起：检测到需求模糊，等待 HR 澄清...'
                  : '⚡ LangGraph 决策主图实时执行中...'}
              </span>
              <span className="font-mono text-[11px] text-blue-700">
                节点 {activeRunNodeIdx + 1} / 5
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1.5 text-[10px]">
              {['1. Query Plan', '2. SQL+RRF检索', '3. 动态维度', '4. 并行Subagent', '5. 证据定级'].map(
                (label, idx) => {
                  const completed = idx < activeRunNodeIdx;
                  const current = idx === activeRunNodeIdx;
                  return (
                    <div
                      key={label}
                      className={`rounded px-2 py-1 text-center font-medium ${
                        current && evalStage === 'hitl_paused'
                          ? 'bg-amber-500 text-white'
                          : current
                            ? 'bg-blue-600 text-white'
                            : completed
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-white text-slate-400'
                      }`}
                    >
                      {label}
                    </div>
                  );
                },
              )}
            </div>
          </div>
        )}
      </section>

      {/* Top Control Strip */}
      <section
        className={`relative rounded-xl border border-slate-200 bg-white p-4 shadow-xs ${
          mobileTab === 'config' ? 'block' : 'hidden lg:block'
        }`}
      >
        <div className="flex flex-col gap-3.5 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <span className="shrink-0 text-xs font-semibold text-slate-500">目标岗位 JD</span>
              <select
                aria-label="选择目标岗位 JD"
                value={selectedJdId}
                onChange={(e) => handleSelectJd(e.target.value)}
                className="max-w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-900 outline-none focus:border-blue-500 focus:bg-white"
              >
                {JOB_DESCRIPTIONS.map((jd) => (
                  <option key={jd.id} value={jd.id}>
                    {jd.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="h-5 w-px bg-slate-200 hidden sm:block" />

            {/* Hard Filters */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1 font-medium text-slate-500">
                <Filter className="h-3.5 w-3.5" />
                硬性预筛：
              </span>
              <select
                aria-label="最低学历"
                value={minEdu}
                onChange={(e) => setMinEdu(e.target.value as '全部' | EducationLevel)}
                className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700"
              >
                <option value="全部">学历不限</option>
                <option value="本科">本科及以上</option>
                <option value="硕士">硕士及以上</option>
              </select>

              <select
                aria-label="最低年限"
                value={minYears}
                onChange={(e) => setMinYears(Number(e.target.value))}
                className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700"
              >
                <option value={0}>年限不限</option>
                <option value={2}>≥ 2 年经验</option>
                <option value={3}>≥ 3 年经验</option>
                <option value={4}>≥ 4 年经验</option>
              </select>

              <div className="flex flex-wrap items-center gap-1" title="必选技能 AND 过滤：蓝色表示必须具备，实时触发 SQL 预筛">
                <span className="text-[11px] font-medium text-slate-400">必选技能(AND)：</span>
                {availableSkillPool.slice(0, 6).map((sk) => {
                  const active = requiredSkills.includes(sk);
                  return (
                    <button
                      key={sk}
                      type="button"
                      onClick={() => toggleSkill(sk)}
                      title={active ? `点击取消必选技能 ${sk}` : `点击将 ${sk} 设为必选技能`}
                      className={`rounded-md px-2 py-0.5 font-mono text-[11px] font-medium transition-colors ${
                        active
                          ? 'bg-blue-600 text-white'
                          : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {sk}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Actions & Funnel */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-[11px] text-slate-700 tabular-nums">
              <span>1,200 份库</span>
              <span className="text-slate-400">→</span>
              <span className="font-semibold text-blue-700">SQL 预筛 {prefilterCount} 人</span>
              <span className="text-slate-400">→</span>
              <span className="font-semibold text-emerald-700">展示 {displayedCandidates.length} 人</span>
            </div>

            <button
              type="button"
              onClick={() => setUploadModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100"
            >
              <FileUp className="h-3.5 w-3.5 text-emerald-600" />
              <span>+ 上传简历入库</span>
            </button>

            <button
              type="button"
              onClick={() => setShowPipelinePopover((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                showPipelinePopover
                  ? 'border-blue-300 bg-blue-50 text-blue-700'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Database className="h-3.5 w-3.5" />
              <span>SQL & 召回管道</span>
            </button>

            <button
              type="button"
              onClick={runLangGraphTrace}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-blue-700"
            >
              <Play className="h-3.5 w-3.5" />
              <span>运行 LangGraph 链路</span>
            </button>

            <button
              type="button"
              onClick={() => setHitlOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 transition-colors hover:bg-amber-100"
            >
              <Zap className="h-3.5 w-3.5 text-amber-600" />
              <span>演示 HITL 澄清</span>
            </button>
          </div>
        </div>

        {/* SQL & Retrieval Pipeline Popover */}
        {showPipelinePopover && (
          <div className="mt-3 rounded-lg border border-blue-200 bg-slate-50 p-3.5 text-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-semibold text-slate-900">
                <GitMerge className="h-4 w-4 text-blue-600" />
                <span>Pydantic Query Plan + 参数化 SQL 预筛 + 混合召回精排链路</span>
              </div>
              <button
                type="button"
                onClick={() => setShowPipelinePopover(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-2.5 grid grid-cols-1 gap-3 lg:grid-cols-2">
              <div className="rounded-md border border-slate-200 bg-white p-2.5">
                <div className="text-[11px] font-semibold text-slate-500">
                  1. 字段白名单 + SQLAlchemy 参数化预筛（模型不接触 SQL）
                </div>
                <pre className="mt-1.5 overflow-x-auto font-mono text-[11px] text-slate-800">
                  {currentJd.queryPlanSummary.sqlTemplate}
                </pre>
              </div>
              <div className="rounded-md border border-slate-200 bg-white p-2.5">
                <div className="text-[11px] font-semibold text-slate-500">
                  2. 双路召回（Dense + BM25）→ RRF (k=60) → Cross-Encoder 精排
                </div>
                <p className="mt-1.5 text-slate-700">
                  语义检索 Query：<span className="font-medium text-blue-700">{currentJd.queryPlanSummary.semanticQuery}</span>
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  当前实时参数：education &gt;= &quot;{minEdu}&quot; · years &gt;= {minYears} · skills CONTAINS{' '}
                  {JSON.stringify(requiredSkills)}
                </p>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Main 3-Column Enterprise Workbench */}
      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left Column: Dynamic Dimensions & Benchmarks */}
        <aside
          className={`space-y-4 lg:col-span-3 ${
            mobileTab === 'config' ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <SlidersHorizontal className="h-4 w-4 text-blue-600" />
                <h2 className="text-sm font-semibold text-slate-900">动态评估维度权重</h2>
                {isWeightsCustomized && (
                  <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700">
                    已实时重算
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={resetWeights}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-blue-600"
              >
                <RotateCcw className="h-3 w-3" />
                <span>重置</span>
              </button>
            </div>
            <p className="mt-1 text-[11px] text-slate-500">
              由 Agent 依据当前 JD 职责动态生成；拖动滑块可实时重算候选人综合排序（当前总权重 {totalWeight}%）。
            </p>

            <div className="mt-4 space-y-4">
              {currentJd.dimensions.map((dim) => {
                const val = weights[dim.id] ?? dim.defaultWeight;
                return (
                  <div key={dim.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-800">{dim.name}</span>
                      <span className="font-mono font-semibold text-blue-700 tabular-nums">
                        {val}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={5}
                      max={60}
                      step={5}
                      value={val}
                      aria-label={`${dim.name} 权重`}
                      onChange={(e) =>
                        setWeights((prev) => ({
                          ...prev,
                          [dim.id]: Number(e.target.value),
                        }))
                      }
                      className="h-1.5 w-full cursor-pointer accent-blue-600"
                    />
                    <div className="text-[11px] leading-snug text-slate-500">{dim.description}</div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Storage Separation & Golden Dataset Card */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
              <Layers className="h-4 w-4 text-blue-600" />
              <span>四存储职责分离 & 评测基线</span>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 text-[11px]">
              <div className="rounded-md border border-slate-100 bg-slate-50 p-2">
                <div className="font-mono font-semibold text-slate-800">PostgreSQL</div>
                <div className="text-slate-500">事实定级与文档版本</div>
              </div>
              <div className="rounded-md border border-slate-100 bg-slate-50 p-2">
                <div className="font-mono font-semibold text-slate-800">MinIO</div>
                <div className="text-slate-500">PDF 原件与解析产物</div>
              </div>
              <div className="rounded-md border border-slate-100 bg-slate-50 p-2">
                <div className="font-mono font-semibold text-slate-800">Redis</div>
                <div className="text-slate-500">异步任务与幂等锁</div>
              </div>
              <div className="rounded-md border border-slate-100 bg-slate-50 p-2">
                <div className="font-mono font-semibold text-slate-800">Milvus</div>
                <div className="text-slate-500">仅承担召回 · 级联清理</div>
              </div>
            </div>

            <div className="mt-3 rounded-lg border border-blue-100 bg-blue-50/50 p-3 text-[11px]">
              <div className="font-semibold text-blue-900">320 条 Golden Dataset 实测</div>
              <div className="mt-1.5 grid grid-cols-2 gap-y-1 font-mono text-slate-700 tabular-nums">
                <span>Top-10 召回：92.6%</span>
                <span>条件抽取：94.2%</span>
                <span>引用支持：96.3%</span>
                <span>越权拦截：100%</span>
              </div>
            </div>
          </div>
        </aside>

        {/* Center Column: Candidate Ranking & Deep-Dive Report */}
        <section
          className={`min-w-0 space-y-4 lg:col-span-5 ${
            mobileTab === 'list' || mobileTab === 'report' ? 'block' : 'hidden lg:block'
          }`}
        >
          {/* Candidate List */}
          <div
            className={`rounded-xl border border-slate-200 bg-white p-4 shadow-xs ${
              mobileTab === 'list' ? 'block' : 'hidden lg:block'
            }`}
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900">
                通过预筛候选人（{displayedCandidates.length} / {candidates.length}）
              </h2>
              <button
                type="button"
                onClick={() => setOnlyShowPassed((v) => !v)}
                className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                  onlyShowPassed
                    ? 'border-blue-200 bg-blue-50 text-blue-700'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {onlyShowPassed
                  ? `仅看通过预筛 (隐藏 ${candidates.length - prefilterCount} 人)`
                  : `含未通过 (${candidates.length - prefilterCount})`}
              </button>
            </div>

            {/* Close-score Tie-Breaker HITL Prompt */}
            {closeScorePair && (
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50/80 px-3 py-2 text-xs">
                <div className="flex items-center gap-2 text-amber-900">
                  <Scale className="h-4 w-4 shrink-0 text-amber-600" />
                  <span>
                    检测到分差接近：<strong>{closeScorePair.first.candidate.name}</strong>（
                    {closeScorePair.first.finalScore}分）vs{' '}
                    <strong>{closeScorePair.second.candidate.name}</strong>（
                    {closeScorePair.second.finalScore}分），分差仅 {closeScorePair.diff} 分
                  </span>
                </div>
                <button
                  type="button"
                  onClick={openTieBreakerModal}
                  className="inline-flex items-center gap-1 rounded-md bg-amber-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-700"
                >
                  <Zap className="h-3 w-3" />
                  <span>发起 HITL 择优</span>
                </button>
              </div>
            )}

            {displayedCandidates.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50/70 p-6 text-center">
                <div className="text-xs font-bold text-slate-900">
                  硬性预筛空集 · 流程早停（未触发大模型评估）
                </div>
                <p className="mt-1.5 text-xs text-slate-500">
                  当前条件（{minEdu === '全部' ? '学历不限' : `${minEdu}及以上`} · ≥ {minYears} 年
                  {requiredSkills.length > 0 ? ` · ${requiredSkills.join(' / ')}` : ''}）下无命中候选人，系统按规则直接终止后续 LLM 评估以节省算力。
                </p>
                <div className="mt-3 flex justify-center gap-2">
                  <button
                    type="button"
                    onClick={resetHardFilters}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>重置硬性条件</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setOnlyShowPassed(false)}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    查看全部候选人
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                {displayedCandidates.map((row, idx) => {
                  const {
                    candidate,
                    finalScore,
                    weightDelta,
                    finalBadge,
                    hasNullDimension,
                    passesHardFilter,
                    hitlRuleLabel,
                    isTieWinner,
                  } = row;
                  const isSelected = candidate.id === selectedCandidate?.id;

                return (
                  <button
                    key={candidate.id}
                    type="button"
                    onClick={() => {
                      setSelectedCandId(candidate.id);
                      setActiveChunkId(null);
                      setMobileTab('report');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className={`w-full rounded-lg border p-3 text-left transition-all ${
                      isSelected
                        ? 'border-blue-500 bg-blue-50/40 ring-1 ring-blue-500/20'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-slate-400">
                            #{idx + 1}
                          </span>
                          <span className="text-sm font-bold text-slate-900">{candidate.name}</span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${badgeClass(finalBadge)}`}
                          >
                            {finalBadge}
                          </span>
                          {hitlRuleLabel && (
                            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                              HITL 已修正
                            </span>
                          )}
                          {isTieWinner && (
                            <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-800">
                              HR 择优胜出
                            </span>
                          )}
                        </div>
                        <div className="mt-1 truncate text-xs text-slate-600">
                          {candidate.education} · {candidate.school} · {candidate.years} 年经验
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        <div className="flex items-baseline justify-end gap-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
                          {weightDelta !== 0 && (
                            <span
                              className={`text-[11px] font-semibold ${
                                weightDelta > 0 ? 'text-emerald-600' : 'text-rose-600'
                              }`}
                            >
                              {weightDelta > 0 ? `+${weightDelta}` : weightDelta}
                            </span>
                          )}
                          <span>{finalScore}</span>
                          <span className="text-xs font-normal text-slate-400">分</span>
                        </div>
                        <div className="font-mono text-[10px] text-slate-500 tabular-nums">
                          Rerank {candidate.retrieval.rerankScore.toFixed(2)}
                        </div>
                      </div>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px]">
                      <span className="font-mono text-slate-500 tabular-nums">
                        Dense {candidate.retrieval.denseScore.toFixed(2)} · BM25{' '}
                        {candidate.retrieval.bm25Score.toFixed(2)} · RRF{' '}
                        {candidate.retrieval.rrfScore.toFixed(2)}
                      </span>
                      {hasNullDimension ? (
                        <span className="font-medium text-amber-700">含 null 保护维度</span>
                      ) : !passesHardFilter ? (
                        <span className="text-slate-500">未过 SQL 硬性门槛</span>
                      ) : (
                        <span className="text-emerald-700">全维度已取证</span>
                      )}
                      <span className="inline-flex items-center gap-1 font-semibold text-blue-600 lg:hidden">
                        <span>查看报告</span>
                        <ArrowRight className="h-3 w-3" />
                      </span>
                    </div>
                  </button>
                );
              })}
              </div>
            )}
          </div>

          {/* Selected Candidate Deep-Dive */}
          {selectedRow && selectedCandidate ? (
          <div
            className={`rounded-xl border border-slate-200 bg-white p-4 shadow-xs ${
              mobileTab === 'report' ? 'block' : 'hidden lg:block'
            }`}
          >
            <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2.5 lg:hidden">
              <button
                type="button"
                onClick={() => {
                  setMobileTab('list');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>返回列表</span>
              </button>
              <span className="font-mono text-[11px] text-slate-500">可回溯评估报告</span>
            </div>
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3.5">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-slate-900">{selectedCandidate.name}</h3>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${badgeClass(selectedRow.finalBadge)}`}
                  >
                    {selectedRow.finalBadge}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  {selectedCandidate.title} · 综合置信度{' '}
                  <span className="font-mono font-semibold text-slate-700 tabular-nums">
                    {Math.round(selectedRow.evalData.overallConfidence * 100)}%
                  </span>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleDeleteCandidate(selectedCandidate)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-rose-600 transition-colors hover:border-rose-200 hover:bg-rose-50"
                  title="删除材料并级联清理 Milvus 向量"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>删档清向量</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyMarkdownReport}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
                >
                  <ClipboardCopy className="h-3.5 w-3.5 text-blue-600" />
                  <span>复制 Markdown 报告</span>
                </button>
              </div>
            </div>

            {/* Recommendation & Risks */}
            <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs leading-relaxed text-slate-700">
              <div className="font-semibold text-slate-900">可回溯综合推荐结论</div>
              <p className="mt-1">{selectedRow.evalData.recommendation}</p>
              {selectedRow.evalData.riskItems.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {selectedRow.evalData.riskItems.map((risk) => (
                    <span
                      key={risk}
                      className="inline-flex items-center gap-1 rounded bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-700 ring-1 ring-rose-200"
                    >
                      <AlertTriangle className="h-3 w-3 shrink-0" />
                      {risk}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Dimension Breakdown */}
            <div className="mt-4 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-900">分维度并行 Subagent 取证结果</span>
                <span className="text-[11px] text-slate-500">点击蓝色引用徽标即可定位右侧 PDF 原文</span>
              </div>

              {selectedRow.evalData.dimensions.map((dimEval) => {
                const def = currentJd.dimensions.find((d) => d.id === dimEval.dimensionId);
                const meta = dimStatusMeta(dimEval.status);

                return (
                  <div
                    key={dimEval.dimensionId}
                    className="rounded-lg border border-slate-200 p-3 transition-colors hover:border-slate-300"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-900">
                          {def?.name ?? dimEval.dimensionId}
                        </span>
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${meta.cls}`}
                        >
                          {meta.label}
                        </span>
                        {dimEval.fallbackTriggered && (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600">
                            单分支降级隔离
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 font-mono text-xs tabular-nums">
                        <span className="text-[11px] text-slate-400">
                          {dimEval.subagentLatencyMs}ms
                        </span>
                        {dimEval.score === null ? (
                          <span className="rounded bg-amber-100 px-2 py-0.5 font-bold text-amber-800">
                            null
                          </span>
                        ) : (
                          <span className="font-bold text-slate-900">{dimEval.score} 分</span>
                        )}
                      </div>
                    </div>

                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{dimEval.summary}</p>

                    {dimEval.riskNote && (
                      <div className="mt-2 flex items-start gap-1.5 rounded bg-amber-50/80 px-2.5 py-1.5 text-[11px] text-amber-800">
                        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                        <span>{dimEval.riskNote}</span>
                      </div>
                    )}

                    {/* Clickable Evidence Badges + Inline HITL Trigger for null */}
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {dimEval.evidenceRefs.length === 0 ? (
                          <span className="text-[11px] italic text-slate-400">
                            无可用原文片段（未编造引用）
                          </span>
                        ) : (
                          dimEval.evidenceRefs.map((ref) => {
                            const isActive = activeChunkId === ref.chunkId;
                            return (
                              <button
                                key={ref.chunkId}
                                type="button"
                                onClick={() => handleLocateEvidence(ref.chunkId)}
                                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[11px] font-medium transition-colors ${
                                  isActive
                                    ? 'border-blue-600 bg-blue-600 text-white'
                                    : ref.matchType === 'conflict_detected'
                                      ? 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                                      : 'border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100'
                                }`}
                              >
                                <FileText className="h-3 w-3" />
                                <span>
                                  P{ref.page} · {ref.chunkId}
                                </span>
                              </button>
                            );
                          })
                        )}
                      </div>

                      {(dimEval.status === 'missing_evidence' || dimEval.status === 'conflict') && (
                        <button
                          type="button"
                          onClick={() =>
                            openNullModal(
                              selectedCandidate.id,
                              selectedCandidate.name,
                              dimEval,
                              def?.name ?? dimEval.dimensionId,
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 transition-colors hover:bg-amber-100"
                        >
                          <Zap className="h-3 w-3 text-amber-600" />
                          <span>HITL 补充证据 / 人工核验</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          ) : null}
        </section>

        {/* Right Column: Evidence PDF Viewer & MCP Audit Log */}
        <aside
          className={`min-w-0 lg:col-span-4 ${
            mobileTab === 'report' ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="rounded-xl border border-slate-200 bg-white shadow-xs lg:sticky lg:top-[72px]">
            {/* Tabs */}
            <div className="flex border-b border-slate-200 px-3 pt-2">
              <button
                type="button"
                onClick={() => setRightTab('evidence')}
                className={`flex items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-semibold transition-colors ${
                  rightTab === 'evidence'
                    ? 'border-blue-600 text-blue-700'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
                <span>原件溯源（PDF Chunk）</span>
              </button>
              <button
                type="button"
                onClick={() => setRightTab('mcp')}
                className={`flex items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-semibold transition-colors ${
                  rightTab === 'mcp'
                    ? 'border-blue-600 text-blue-700'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <Lock className="h-3.5 w-3.5" />
                <span>MCP 审计日志</span>
                <span className="rounded-full bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600">
                  {MCP_AUDIT_LOGS.length}
                </span>
              </button>
            </div>

            {rightTab === 'evidence' ? (
              selectedCandidate ? (
              <div className="p-4">
                {/* Document Version Metadata */}
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-[11px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-800">
                      {selectedCandidate.name} · 简历解析原件
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-mono font-semibold text-emerald-700 ring-1 ring-emerald-200">
                        {selectedCandidate.resumeDoc.docVersion}
                      </span>
                      <button
                        type="button"
                        onClick={() => setPdfPreviewOpen(true)}
                        className="inline-flex items-center gap-1 rounded border border-blue-200 bg-white px-2 py-0.5 font-medium text-blue-700 hover:bg-blue-50"
                      >
                        <Eye className="h-3 w-3" />
                        <span>预览 A4 原件</span>
                      </button>
                    </div>
                  </div>
                  <div className="mt-1.5 space-y-0.5 font-mono text-[10px] text-slate-500">
                    <div className="truncate">MinIO: {selectedCandidate.resumeDoc.minioKey}</div>
                    <div>
                      解析器：{selectedCandidate.resumeDoc.parsedBy} · SHA256:{' '}
                      {selectedCandidate.resumeDoc.sha256}
                    </div>
                  </div>
                </div>

                {/* Simulated PDF Pages */}
                <div className="mt-3 max-h-[620px] space-y-4 overflow-y-auto pr-1">
                  {selectedCandidate.resumeDoc.pages.map((page) => (
                    <div
                      key={page.pageNumber}
                      className="rounded-lg border border-slate-200 bg-slate-50/40 p-3"
                    >
                      <div className="mb-2 flex items-center justify-between border-b border-slate-200/80 pb-1.5 text-[11px]">
                        <span className="font-mono font-semibold text-slate-600">
                          PAGE {page.pageNumber} / {selectedCandidate.resumeDoc.totalPages}
                        </span>
                        <span className="text-slate-400">可信证据坐标映射</span>
                      </div>

                      <div className="space-y-2.5">
                        {page.chunks.map((chunk) => {
                          const isFocused = activeChunkId === chunk.chunkId;
                          const isFlashing = flashChunkId === chunk.chunkId;
                          const isConflict = chunk.highlightType === 'conflict';

                          return (
                            <div
                              key={chunk.chunkId}
                              ref={(el) => {
                                chunkRefs.current[chunk.chunkId] = el;
                              }}
                              onClick={() => setActiveChunkId(chunk.chunkId)}
                              className={`cursor-pointer rounded-md border p-2.5 text-xs transition-all ${
                                isFlashing ? 'chunk-flash ' : ''
                              }${
                                isFocused
                                  ? isConflict
                                    ? 'border-rose-500 bg-rose-50/70 ring-1 ring-rose-300'
                                    : 'border-blue-500 bg-blue-50/70 ring-1 ring-blue-300'
                                  : isConflict
                                    ? 'border-rose-200 bg-rose-50/30 hover:border-rose-300'
                                    : 'border-slate-200 bg-white hover:border-slate-300'
                              }`}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-1">
                                <span className="text-[11px] font-semibold text-slate-800">
                                  {chunk.section}
                                </span>
                                <span className="font-mono text-[10px] text-slate-400">
                                  {chunk.chunkId} · bbox[{chunk.bbox.join(',')}]
                                </span>
                              </div>
                              <p className="mt-1.5 leading-relaxed text-slate-700">{chunk.text}</p>

                              {isFocused && (
                                <div
                                  className={`mt-2 flex items-center gap-1.5 rounded px-2 py-1 text-[11px] font-medium ${
                                    isConflict
                                      ? 'bg-rose-100 text-rose-800'
                                      : 'bg-emerald-100 text-emerald-800'
                                  }`}
                                >
                                  {isConflict ? (
                                    <>
                                      <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                                      <span>证据协议：检测到履历前后冲突 · 已触发 null 隔离</span>
                                    </>
                                  ) : (
                                    <>
                                      <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                                      <span>证据协议：原文连续匹配 ✓ · 二次鉴权通过</span>
                                    </>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              ) : (
                <div className="p-6 text-center text-xs text-slate-500">
                  当前硬性预筛为空集，流程早停，未拉取候选人 PDF 原件。
                </div>
              )
            ) : (
              <div className="p-4">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-[11px] text-slate-600">
                  <div className="font-semibold text-slate-900">
                    MCP Streamable HTTP 只读安全审计
                  </div>
                  <p className="mt-1">
                    所有岗位、候选人、档案工具收敛为只读能力；身份仅取自 Token，越权统一返回 404，审计日志严格脱敏不落原文。
                  </p>
                </div>

                <div className="mt-3 space-y-2.5">
                  {MCP_AUDIT_LOGS.map((log) => {
                    const is404 = log.httpStatus === 404;
                    return (
                      <div
                        key={log.id}
                        className={`rounded-lg border p-3 text-xs ${
                          is404 ? 'border-rose-200 bg-rose-50/40' : 'border-slate-200 bg-white'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-bold text-slate-900">{log.toolName}</span>
                          <div className="flex items-center gap-1.5 font-mono text-[11px]">
                            <span
                              className={`rounded px-1.5 py-0.5 font-semibold ${
                                is404
                                  ? 'bg-rose-100 text-rose-700'
                                  : 'bg-emerald-100 text-emerald-700'
                              }`}
                            >
                              HTTP {log.httpStatus}
                            </span>
                            <span className="text-slate-400 tabular-nums">{log.latencyMs}ms</span>
                          </div>
                        </div>
                        <div className="mt-1 font-mono text-[11px] text-slate-500">
                          {log.timestamp} · {log.scope}
                        </div>
                        <p className="mt-1.5 text-[11px] text-slate-700">{log.note}</p>
                        <div className="mt-2 flex flex-wrap gap-1.5 font-mono text-[10px]">
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-600">
                            TokenIdentityOnly: true
                          </span>
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-600">
                            RawTextRedacted: true
                          </span>
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-600">
                            Circuit: {log.circuitState}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* LangGraph Trace Drawer */}
      {traceOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-[1px]">
          <div className="flex h-full w-full max-w-xl flex-col border-l border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-blue-600" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    LangGraph 决策主图执行追踪（Trace）
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    业务 State 与只读 Runtime Context 隔离 · Send() 并行 Subagent
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setTraceOpen(false);
                  setTraceRunning(false);
                }}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-5">
              {LANGGRAPH_TRACE_STEPS.slice(0, visibleTraceCount).map((step) => {
                const isWarn = step.status === 'isolated_warning';
                return (
                  <div
                    key={step.id}
                    className={`rounded-lg border p-3.5 ${
                      isWarn ? 'border-amber-200 bg-amber-50/40' : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {isWarn ? (
                          <AlertTriangle className="h-4 w-4 text-amber-600" />
                        ) : (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        )}
                        <span className="text-xs font-bold text-slate-900">{step.title}</span>
                      </div>
                      <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                        {step.durationMs}ms
                      </span>
                    </div>

                    <div className="mt-1 font-mono text-[10px] text-slate-400">
                      node: {step.nodeName}
                    </div>
                    <p className="mt-1.5 text-xs text-slate-700">{step.summary}</p>

                    <ul className="mt-2 space-y-1">
                      {step.details.map((d) => (
                        <li key={d} className="text-[11px] text-slate-600">
                          · {d}
                        </li>
                      ))}
                    </ul>

                    {step.branches && (
                      <div className="mt-2.5 grid grid-cols-1 gap-1.5 border-t border-amber-200/70 pt-2.5">
                        {step.branches.map((br) => (
                          <div
                            key={br.id}
                            className={`flex items-center justify-between rounded px-2.5 py-1.5 text-[11px] ${
                              br.status === 'degraded_isolated'
                                ? 'bg-amber-100/80 text-amber-900'
                                : 'bg-slate-50 text-slate-700'
                            }`}
                          >
                            <span className="font-medium">
                              {br.candidateName} × {br.dimensionName}
                            </span>
                            <span className="font-mono text-[10px]">
                              {br.note} ({br.latencyMs}ms)
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}

              {traceRunning && (
                <div className="flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs font-medium text-blue-700">
                  <Sparkles className="h-4 w-4 animate-spin" />
                  <span>正在执行下一个 StateGraph 节点...</span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-5 py-3">
              <button
                type="button"
                onClick={runLangGraphTrace}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>重新回放链路</span>
              </button>
              <button
                type="button"
                onClick={() => setTraceOpen(false)}
                className="rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
              >
                完成查看
              </button>
            </div>
          </div>
        </div>
      )}

      {/* HITL Checkpoint Interrupt Modal */}
      {hitlOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <Zap className="h-4 w-4 text-amber-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  LangGraph HITL 中断澄清（Checkpoint 挂起）
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setHitlOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 p-5 text-xs">
              <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-[11px] text-slate-600">
                <div>checkpoint_id: {currentJd.hitlScenario.checkpointId}</div>
                <div>thread_id: {currentJd.hitlScenario.threadId}</div>
                <div>interrupt_node: {currentJd.hitlScenario.triggerNode}</div>
              </div>

              <div className="font-semibold text-slate-900">{currentJd.hitlScenario.question}</div>
              <p className="rounded-md border border-amber-200 bg-amber-50/60 p-2.5 text-amber-900">
                {currentJd.hitlScenario.contextSnippet}
              </p>

              <div className="space-y-2 pt-1">
                {currentJd.hitlScenario.options.map((opt) => {
                  const checked = hitlSelectedOpt === opt.id;
                  return (
                    <label
                      key={opt.id}
                      className={`block cursor-pointer rounded-lg border p-3 transition-colors ${
                        checked
                          ? 'border-blue-600 bg-blue-50/50 ring-1 ring-blue-500/20'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <input
                          type="radio"
                          name="hitl-opt"
                          checked={checked}
                          onChange={() => setHitlSelectedOpt(opt.id)}
                          className="mt-0.5 accent-blue-600"
                        />
                        <div>
                          <div className="font-semibold text-slate-900">{opt.label}</div>
                          <div className="mt-0.5 text-[11px] text-slate-600">{opt.description}</div>
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
              <button
                type="button"
                onClick={() => setHitlOpen(false)}
                className="rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                取消
              </button>
              <button
                type="button"
                disabled={hitlResuming}
                onClick={handleConfirmHitl}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                <Check className="h-3.5 w-3.5" />
                <span>{hitlResuming ? 'Checkpoint 局部重跑中...' : '确认口径并恢复图执行'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Inline HITL Null-Dimension Supplement Modal */}
      {nullModalTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <Zap className="h-4 w-4 text-amber-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  HITL 补充证据与人工定级（{nullModalTarget.candidateName} · {nullModalTarget.dimName}）
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setNullModalTarget(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 p-5 text-xs">
              <div className="rounded-md border border-amber-200 bg-amber-50/70 p-2.5 text-amber-900">
                <span className="font-semibold">当前触发原因（记 null）：</span>
                {nullModalTarget.dimEval.riskNote ?? nullModalTarget.dimEval.summary}
              </div>

              <div className="space-y-2">
                <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 p-2.5 hover:bg-slate-50">
                  <input
                    type="radio"
                    name="null-ruling"
                    checked={nullRuling === 'supplement'}
                    onChange={() => setNullRuling('supplement')}
                    className="accent-blue-600"
                  />
                  <div>
                    <div className="font-semibold text-slate-900">补充有效证据并赋值</div>
                    <div className="text-[11px] text-slate-500">
                      通过面试追问或材料核验补齐证据，取消 null 保护并重算总分
                    </div>
                  </div>
                </label>

                <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 p-2.5 hover:bg-slate-50">
                  <input
                    type="radio"
                    name="null-ruling"
                    checked={nullRuling === 'confirm_conflict'}
                    onChange={() => setNullRuling('confirm_conflict')}
                    className="accent-blue-600"
                  />
                  <div>
                    <div className="font-semibold text-slate-900">确认存在冲突/不足 · 降权处理（65 分）</div>
                    <div className="text-[11px] text-slate-500">
                      经人工确认后按保守分值计入总分，并在报告中保留风险备注
                    </div>
                  </div>
                </label>
              </div>

              {nullRuling === 'supplement' && (
                <div>
                  <div className="mb-1 flex items-center justify-between font-semibold text-slate-700">
                    <span>人工核验后维度得分</span>
                    <span className="font-mono text-blue-700">{nullScoreInput} 分</span>
                  </div>
                  <input
                    type="range"
                    min={60}
                    max={95}
                    step={1}
                    value={nullScoreInput}
                    onChange={(e) => setNullScoreInput(Number(e.target.value))}
                    className="h-1.5 w-full cursor-pointer accent-blue-600"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block font-semibold text-slate-700">
                  人工补充证据 / 核验说明（写入 Checkpoint 审计）
                </label>
                <textarea
                  rows={3}
                  value={nullNoteInput}
                  onChange={(e) => setNullNoteInput(e.target.value)}
                  placeholder="请输入电话核验或一面追问补充的真实依据..."
                  className="w-full rounded-md border border-slate-200 p-2.5 text-xs text-slate-800 outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
              <button
                type="button"
                onClick={() => setNullModalTarget(null)}
                className="rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleConfirmNullSupplement}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <Check className="h-3.5 w-3.5" />
                <span>提交补充并局部重算</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Close-Score Tie-Breaker HITL Modal */}
      {tieBreakerModalOpen && closeScorePair && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-xl rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <Scale className="h-4 w-4 text-amber-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  HITL 候选人分差接近择优（分差 {closeScorePair.diff} 分）
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setTieBreakerModalOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 p-5 text-xs">
              <p className="text-slate-600">
                两位候选人加权得分接近（≤ 3 分），LangGraph 在排序合成前挂起请求 HR / 用人经理最终拍板：
              </p>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {[closeScorePair.first, closeScorePair.second].map((row) => {
                  const selected = tieWinnerId === row.candidate.id;
                  return (
                    <label
                      key={row.candidate.id}
                      className={`cursor-pointer rounded-lg border p-3 transition-colors ${
                        selected
                          ? 'border-blue-600 bg-blue-50/50 ring-1 ring-blue-500/20'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <input
                            type="radio"
                            name="tie-winner"
                            checked={selected}
                            onChange={() => setTieWinnerId(row.candidate.id)}
                            className="accent-blue-600"
                          />
                          <span className="text-sm font-bold text-slate-900">
                            {row.candidate.name}
                          </span>
                        </div>
                        <span className="font-mono font-bold text-blue-700">{row.finalScore} 分</span>
                      </div>
                      <div className="mt-1.5 text-[11px] text-slate-500">
                        {row.candidate.education} · {row.candidate.years} 年 · {row.finalBadge}
                      </div>
                      <p className="mt-1.5 line-clamp-3 text-[11px] text-slate-700">
                        {row.evalData.recommendation}
                      </p>
                    </label>
                  );
                })}
              </div>

              <div>
                <label className="mb-1 block font-semibold text-slate-700">择优拍板理由</label>
                <input
                  type="text"
                  value={tieReasonInput}
                  onChange={(e) => setTieReasonInput(e.target.value)}
                  className="w-full rounded-md border border-slate-200 px-3 py-1.5 text-xs text-slate-800 outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
              <button
                type="button"
                onClick={() => setTieBreakerModalOpen(false)}
                className="rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                暂不决定
              </button>
              <button
                type="button"
                onClick={handleConfirmTieBreaker}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <Check className="h-3.5 w-3.5" />
                <span>确认优先推荐此人</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Auto-Triggered Ambiguous Query HITL Clarification Modal */}
      {queryHitlOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-lg rounded-xl border border-amber-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-amber-50/60 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <Zap className="h-4 w-4 text-amber-600" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    检测到模糊需求 · 自动触发 LangGraph HITL 中断澄清
                  </h3>
                  <p className="font-mono text-[10px] text-amber-800">
                    node: clarify_ambiguous_requirement · checkpoint 已持久化挂起
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setQueryHitlOpen(false);
                  setEvalStage('done');
                }}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3.5 p-5 text-xs">
              <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3 text-amber-900">
                您输入的「<strong>{hrQueryInput}</strong>」缺少明确的<strong>工作年限</strong>与<strong>必选技术栈</strong>，无法直接生成安全的参数化 SQL 预筛条件。请先澄清以下口径，确认后将从 Checkpoint 恢复执行：
              </div>

              <div>
                <label className="mb-1 block font-semibold text-slate-700">1. 目标岗位方向</label>
                <select
                  value={clarifyJdId}
                  onChange={(e) => {
                    const jd = JOB_DESCRIPTIONS.find((j) => j.id === e.target.value) ?? JOB_DESCRIPTIONS[0];
                    setClarifyJdId(jd.id);
                    setClarifyYears(jd.minYears);
                    setClarifySkills(jd.requiredSkills);
                  }}
                  className="w-full rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900"
                >
                  {JOB_DESCRIPTIONS.map((jd) => (
                    <option key={jd.id} value={jd.id}>
                      {jd.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-slate-700">2. 最低工作年限要求</label>
                <div className="flex gap-2">
                  {[
                    { v: 0, label: '年限不限（含应届）' },
                    { v: 2, label: '≥ 2 年经验' },
                    { v: 3, label: '≥ 3 年经验' },
                  ].map((opt) => (
                    <button
                      key={opt.v}
                      type="button"
                      onClick={() => setClarifyYears(opt.v)}
                      className={`flex-1 rounded-md border py-1.5 text-xs font-medium ${
                        clarifyYears === opt.v
                          ? 'border-blue-600 bg-blue-50 text-blue-700'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-slate-700">
                  3. 勾选必选技术栈（SQL 白名单预筛）
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {KNOWN_SKILLS.map((sk) => {
                    const active = clarifySkills.includes(sk);
                    return (
                      <button
                        key={sk}
                        type="button"
                        onClick={() =>
                          setClarifySkills((prev) =>
                            prev.includes(sk) ? prev.filter((x) => x !== sk) : [...prev, sk],
                          )
                        }
                        className={`rounded-md px-2.5 py-1 font-mono text-[11px] font-medium ${
                          active
                            ? 'bg-blue-600 text-white'
                            : 'border border-slate-200 bg-slate-50 text-slate-600'
                        }`}
                      >
                        {sk}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
              <button
                type="button"
                onClick={() => {
                  setQueryHitlOpen(false);
                  setEvalStage('done');
                }}
                className="rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleConfirmQueryClarification}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <Check className="h-3.5 w-3.5" />
                <span>确认口径并恢复 Checkpoint 执行</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Resume Upload & 3-Stage Ingestion Modal */}
      <ResumeUploadModal
        open={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
        onCandidateAdded={handleCandidateAdded}
      />

      {/* Simulated A4 PDF Resume Modal */}
      <SimulatedPdfModal
        open={pdfPreviewOpen}
        candidate={selectedCandidate}
        activeChunkId={activeChunkId}
        onSelectChunk={(chunkId) => setActiveChunkId(chunkId)}
        onClose={() => setPdfPreviewOpen(false)}
      />
    </div>
  );
};
