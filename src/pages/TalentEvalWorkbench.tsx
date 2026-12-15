import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Eye,
  FileText,
  FileUp,
  Filter,
  GraduationCap,
  Info,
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
  UserCheck,
  Users,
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
import {
  ArchDrawerTrigger,
  ArchSpecDrawer,
  FeedbackModal,
  MobileTabCapsule,
  PipelineStepStrip,
} from '../components/EnterpriseUi';
import { ResumeUploadModal } from '../components/ResumeUploadModal';
import { SimulatedPdfModal } from '../components/SimulatedPdfModal';
import { useOverlay } from '../hooks/useOverlay';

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
      return 'bg-[var(--accent-tint)] text-[var(--accent)] ring-1 ring-[var(--accent-line)]';
    case '证据不足(null)':
      return 'bg-amber-50 text-amber-700 ring-1 ring-amber-200';
    case '材料冲突(null)':
      return 'bg-rose-50 text-rose-700 ring-1 ring-rose-200';
    case '硬性不匹配':
      return 'bg-[#F5F6F8] text-[#646A73] ring-1 ring-[#E5E6EB]';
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
      return { label: '经验不匹配', cls: 'bg-[#F5F6F8] text-[#646A73] border-[#E5E6EB]' };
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
  const [archDrawerOpen, setArchDrawerOpen] = useState(false);
  const [emptyFilterModalOpen, setEmptyFilterModalOpen] = useState(false);

  // Dynamic dimension weights
  const [weights, setWeights] = useState<Record<string, number>>(() =>
    Object.fromEntries(currentJd.dimensions.map((d) => [d.id, d.defaultWeight])),
  );

  // Candidate selection & evidence focus
  const [selectedCandId, setSelectedCandId] = useState<string>(CANDIDATES[0].id);
  const [rightTab, setRightTab] = useState<'report' | 'evidence' | 'mcp'>('report');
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

  useOverlay(traceOpen, () => {
    setTraceOpen(false);
    setTraceRunning(false);
  });
  useOverlay(hitlOpen, () => setHitlOpen(false));
  useOverlay(nullModalTarget !== null, () => setNullModalTarget(null));
  useOverlay(queryHitlOpen, () => {
    setQueryHitlOpen(false);
    setEvalStage('done');
  });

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

  useEffect(() => {
    if (onlyShowPassed && prefilterCount === 0) {
      setEmptyFilterModalOpen(true);
    } else {
      setEmptyFilterModalOpen(false);
    }
  }, [onlyShowPassed, prefilterCount]);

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

  useOverlay(tieBreakerModalOpen && closeScorePair !== null, () => setTieBreakerModalOpen(false));

  // Scroll & flash PDF chunk when clicking an evidence badge (open modal on mobile)
  const handleLocateEvidence = (chunkId: string) => {
    setMobileTab('report');
    setRightTab('evidence');
    setActiveChunkId(chunkId);
    setFlashChunkId(chunkId);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setPdfPreviewOpen(true);
    }
  };

  useEffect(() => {
    if (!activeChunkId || rightTab !== 'evidence') return;
    let frame = 0;
    const timer = window.setTimeout(() => {
      setFlashChunkId((curr) => (curr === activeChunkId ? null : curr));
    }, 2400);

    if (window.innerWidth >= 1024) {
      frame = window.requestAnimationFrame(() => {
        chunkRefs.current[activeChunkId]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    }

    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, [activeChunkId, rightTab]);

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
    const jdId = currentJd.id;
    const opt = currentJd.hitlScenario.options.find((o) => o.id === hitlSelectedOpt);
    if (!opt) return;
    setHitlResuming(true);
    setTimeout(() => {
      setHitlResuming(false);
      setHitlOpen(false);
      setHitlOverrides((prev) => ({
        ...prev,
        [`${jdId}:${opt.affectedCandidateId}`]: {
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
      showToast('当前岗位至少需保留 1 份候选人档案');
      return;
    }
    const remaining = candidates.filter((c) => c.id !== cand.id);
    setCandidates((prev) => prev.filter((c) => c.id !== cand.id));
    if (selectedCandId === cand.id) {
      setSelectedCandId(remaining[0]?.id ?? '');
      setActiveChunkId(null);
      setFlashChunkId(null);
    }
    showToast(`已归档移除「${cand.name}」并同步清理检索索引`);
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
    <div className="mx-auto max-w-[1160px] px-4 pt-3 pb-8 sm:px-6">
      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed right-4 bottom-4 left-4 z-50 flex items-center gap-2 rounded-md bg-[#1F2329] px-4 py-3 text-xs font-medium text-white sm:right-6 sm:bottom-6 sm:left-auto">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Mobile Sticky 3-Tab Capsule Bar */}
      <MobileTabCapsule
        tabs={[
          { id: 'config', label: '筛选与权重', icon: SlidersHorizontal },
          { id: 'list', label: `候选人榜 (${displayedCandidates.length})`, icon: Users },
          { id: 'report', label: '评估报告', icon: FileText },
        ]}
        activeTab={mobileTab}
        onSelect={setMobileTab}
      />

      {/* Integrated Compact Top Bar: JD + natural language search + business actions */}
      <section
        className={`rounded-lg border border-[#E5E6EB] bg-white px-4 py-3 ${
          mobileTab === 'list' ? 'block' : 'hidden lg:block'
        }`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleStartEvalFromQuery();
          }}
          className="flex flex-col gap-2 lg:flex-row lg:items-center"
        >
          <div className="flex min-w-0 items-center gap-2 lg:w-[250px] lg:shrink-0">
            <span className="icon-badge icon-badge-sm">
              <UserCheck className="h-3.5 w-3.5" />
            </span>
            <select
              aria-label="选择招聘岗位"
              value={selectedJdId}
              onChange={(e) => handleSelectJd(e.target.value)}
              className="field-input min-w-0 flex-1 px-2.5 py-1.5 text-[12px] font-medium"
            >
              {JOB_DESCRIPTIONS.map((jd) => (
                <option key={jd.id} value={jd.id}>
                  {jd.title}
                </option>
              ))}
            </select>
          </div>

          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#8F959E]" />
            <input
              type="text"
              value={hrQueryInput}
              onChange={(e) => setHrQueryInput(e.target.value)}
              placeholder="输入招聘要求，如：找北京 3 年以上熟悉 Python、LangGraph 和 RAG 的后端工程师"
              className="field-input w-full py-1.5 pr-3 pl-8 text-[13px]"
            />
          </div>

          <button
            type="submit"
            disabled={evalStage === 'running'}
            className="btn-primary shrink-0 text-[12px]"
          >
            {evalStage === 'running' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
            <span>{evalStage === 'running' ? '正在评估...' : '智能检索评估'}</span>
          </button>
        </form>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-[11px]">
            <span className="text-[#8F959E]">常用寻访模板：</span>
            <button
              type="button"
              onClick={() =>
                handleStartEvalFromQuery(
                  '找北京 2 年以上熟悉 Python、LangGraph、RAG 的 AI Agent 后端工程师',
                )
              }
              className="min-h-[28px] rounded-md border border-[#E5E6EB] bg-white px-2 py-0.5 font-medium text-[#4E5358] transition-colors hover:bg-[#F5F6F8]"
            >
              AI Agent 后端（≥2年）
            </button>
            <button
              type="button"
              onClick={() =>
                handleStartEvalFromQuery('帮我找一个靠谱的 AI 后端工程师，能扛事就行')
              }
              className="min-h-[28px] rounded-md border border-amber-200 bg-amber-50/60 px-2 py-0.5 font-medium text-amber-800 transition-colors hover:bg-amber-100"
            >
              宽泛需求（触发口径澄清）
            </button>
            <button
              type="button"
              onClick={() =>
                handleStartEvalFromQuery(
                  '找北京 3 年以上熟悉 Java、SpringBoot、MySQL 高并发的后端工程师',
                )
              }
              className="min-h-[28px] rounded-md border border-[#E5E6EB] bg-white px-2 py-0.5 font-medium text-[#4E5358] transition-colors hover:bg-[#F5F6F8]"
            >
              Java 分布式后端（≥3年）
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setUploadModalOpen(true)}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-[#E5E6EB] bg-white px-2.5 py-1 text-[12px] font-medium text-[#1F2329] transition-colors hover:bg-[#F5F6F8]"
            >
              <FileUp className="h-3.5 w-3.5 text-[var(--accent)]" />
              <span>导入简历</span>
            </button>
            <button
              type="button"
              onClick={() => setHitlOpen(true)}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-[#E5E6EB] bg-white px-2.5 py-1 text-[12px] font-medium text-[#1F2329] transition-colors hover:bg-[#F5F6F8]"
            >
              <Zap className="h-3.5 w-3.5 text-amber-600" />
              <span>口径复核</span>
            </button>
            <ArchDrawerTrigger onClick={() => setArchDrawerOpen(true)} />
          </div>
        </div>

        <div className="mt-2.5">
          <PipelineStepStrip
            title={
              evalStage === 'hitl_paused'
                ? '需求口径待确认（已暂停）'
                : evalStage === 'running'
                  ? '多维取证评估执行中'
                  : prefilterCount === 0
                    ? '硬性门槛未命中 · 评估已早停'
                    : '评估链路就绪'
            }
            steps={[
              '1. 需求解析',
              '2. 预筛与召回',
              '3. 维度对齐',
              '4. 并行取证',
              '5. 证据定级',
            ]}
            activeIdx={prefilterCount === 0 && evalStage === 'done' ? 1 : activeRunNodeIdx}
            status={
              evalStage === 'running'
                ? 'running'
                : evalStage === 'hitl_paused'
                  ? 'paused'
                  : prefilterCount === 0
                    ? 'error'
                    : 'done'
            }
            summaryText={`人才库 1,200 份 → 达标 ${prefilterCount} 人 → 当前展示 ${displayedCandidates.length} 人`}
            actionLabel="查看节点追踪"
            onAction={runLangGraphTrace}
          />
        </div>
      </section>

      {/* Integrated split review desk: filters & weights | candidate roster | report & originals */}
      <div className="mt-3 overflow-hidden rounded-lg border border-[#E5E6EB] bg-white lg:grid lg:h-[calc(100dvh-var(--nav-h)-196px)] lg:min-h-[620px] lg:grid-cols-12">
        {/* Left Column: Hard Filters & Dynamic Dimension Weights */}
        <aside
          className={`min-w-0 lg:col-span-3 lg:h-full lg:overflow-y-auto ${
            mobileTab === 'config' ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="space-y-4 p-4">
            <div className="lg:hidden">
              <label className="mb-1 block text-[11px] font-medium text-[#646A73]">招聘岗位</label>
              <select
                aria-label="选择招聘岗位"
                value={selectedJdId}
                onChange={(e) => handleSelectJd(e.target.value)}
                className="field-input w-full px-2.5 py-1.5 text-[12px] font-medium"
              >
                {JOB_DESCRIPTIONS.map((jd) => (
                  <option key={jd.id} value={jd.id}>
                    {jd.title}
                  </option>
                ))}
              </select>
            </div>

            {/* Hard Filters */}
            <div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[#1F2329]">
                  <Filter className="h-3.5 w-3.5 text-[var(--accent)]" />
                  <span>准入门槛（SQL 预筛）</span>
                </div>
                <button
                  type="button"
                  onClick={resetHardFilters}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#646A73] hover:text-[var(--accent)]"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>重置</span>
                </button>
              </div>

              <div className="mt-2.5 grid grid-cols-2 gap-2">
                <select
                  aria-label="最低学历"
                  value={minEdu}
                  onChange={(e) => setMinEdu(e.target.value as '全部' | EducationLevel)}
                  className="field-input px-2 py-1.5 text-[12px]"
                >
                  <option value="全部">学历不限</option>
                  <option value="本科">本科及以上</option>
                  <option value="硕士">硕士及以上</option>
                </select>

                <select
                  aria-label="最低年限"
                  value={minYears}
                  onChange={(e) => setMinYears(Number(e.target.value))}
                  className="field-input px-2 py-1.5 text-[12px]"
                >
                  <option value={0}>年限不限</option>
                  <option value={2}>≥ 2 年经验</option>
                  <option value={3}>≥ 3 年经验</option>
                  <option value={4}>≥ 4 年经验</option>
                </select>
              </div>

              <div className="mt-2.5">
                <div className="mb-1.5 text-[11px] text-[#646A73]">必备技能</div>
                <div className="flex flex-wrap gap-1">
                  {availableSkillPool.slice(0, 6).map((sk) => {
                    const active = requiredSkills.includes(sk);
                    return (
                      <button
                        key={sk}
                        type="button"
                        onClick={() => toggleSkill(sk)}
                        className={`min-h-[26px] rounded px-2 py-0.5 font-mono text-[11px] font-medium transition-colors ${
                          active
                            ? 'bg-[var(--accent)] text-white'
                            : 'border border-[#E5E6EB] bg-white text-[#4E5358] hover:bg-[#F5F6F8]'
                        }`}
                      >
                        {sk}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Dynamic Dimension Weights */}
            <div className="border-t border-[#E5E6EB] pt-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--accent)]" />
                  <h2 className="text-[12px] font-semibold text-[#1F2329]">动态评估维度权重</h2>
                  {isWeightsCustomized && (
                    <span className="rounded bg-[var(--accent-tint)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent)]">
                      已实时重算
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={resetWeights}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#646A73] hover:text-[var(--accent)]"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>重置</span>
                </button>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-[#646A73]">
                由 Agent 依据当前 JD 职责动态生成；拖动滑块可实时重算候选人综合排序（当前总权重{' '}
                {totalWeight}%）。
              </p>

              <div className="mt-3 space-y-3">
                {currentJd.dimensions.map((dim) => {
                  const val = weights[dim.id] ?? dim.defaultWeight;
                  return (
                    <div key={dim.id} className="space-y-1">
                      <div className="flex items-center justify-between text-[12px]">
                        <span className="font-medium text-[#1F2329]">{dim.name}</span>
                        <span className="font-mono font-semibold text-[var(--accent)] tabular-nums">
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
                        className="h-1.5 w-full cursor-pointer accent-[var(--accent)]"
                      />
                      <div className="text-[11px] leading-snug text-[#8F959E]">
                        {dim.description}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Position Recruitment Specification Summary */}
            <div className="border-t border-[#E5E6EB] pt-4">
              <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[#1F2329]">
                <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent)]" />
                <span>当前岗位录用规格</span>
              </div>
              <dl className="mt-2.5 space-y-2 text-[12px]">
                <div className="flex items-center justify-between border-b border-[#F0F1F3] pb-1.5">
                  <dt className="text-[#646A73]">用人部门</dt>
                  <dd className="font-medium text-[#1F2329]">{currentJd.department}</dd>
                </div>
                <div className="flex items-center justify-between border-b border-[#F0F1F3] pb-1.5">
                  <dt className="text-[#646A73]">工作地 / 薪资</dt>
                  <dd className="font-medium text-[#1F2329]">
                    {currentJd.city} · {currentJd.salaryRange}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-[#646A73]">在库候选人</dt>
                  <dd className="font-mono font-semibold text-[var(--accent)]">
                    {candidates.length} 份档案
                  </dd>
                </div>
              </dl>
              <div className="mt-3 rounded-md bg-[#F7F8FA] p-2.5 text-[11px] leading-relaxed text-[#646A73]">
                评估准则：每项结论须关联简历原文片段；材料缺失或履历时间冲突项独立标记待核验，不直接折算为 0 分。
              </div>
            </div>
          </div>
        </aside>

        {/* Center Column: Candidate Roster */}
        <section
          className={`min-w-0 border-t border-[#E5E6EB] lg:col-span-4 lg:h-full lg:overflow-y-auto lg:border-t-0 lg:border-l ${
            mobileTab === 'list' ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[13px] font-semibold text-[#1F2329]">
                通过预筛候选人（{displayedCandidates.length} / {candidates.length}）
              </h2>
              <button
                type="button"
                onClick={() => setOnlyShowPassed((v) => !v)}
                className={`min-h-[28px] rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  onlyShowPassed
                    ? 'bg-[var(--accent-tint)] text-[var(--accent)]'
                    : 'border border-[#E5E6EB] bg-white text-[#4E5358] hover:bg-[#F5F6F8]'
                }`}
              >
                {onlyShowPassed
                  ? `仅看通过预筛 (隐藏 ${candidates.length - prefilterCount} 人)`
                  : `含未通过 (${candidates.length - prefilterCount})`}
              </button>
            </div>

            {/* Close-score Tie-Breaker HITL Prompt */}
            {closeScorePair && (
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-200 bg-amber-50/60 px-3 py-2 text-[12px]">
                <div className="flex items-center gap-2 text-amber-900">
                  <Scale className="h-3.5 w-3.5 shrink-0 text-amber-600" />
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
                  className="inline-flex items-center gap-1 rounded bg-amber-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-700"
                >
                  <Zap className="h-3 w-3" />
                  <span>发起 HITL 择优</span>
                </button>
              </div>
            )}

            {displayedCandidates.length === 0 ? (
              <div className="rounded-md border border-dashed border-[#D0D3D6] bg-[#F7F8FA] p-6 text-center">
                <div className="text-[12px] font-semibold text-[#1F2329]">
                  硬性预筛空集 · 流程早停（未触发大模型评估）
                </div>
                <p className="mt-1.5 text-[12px] text-[#646A73]">
                  当前条件（{minEdu === '全部' ? '学历不限' : `${minEdu}及以上`} · ≥ {minYears} 年
                  {requiredSkills.length > 0 ? ` · ${requiredSkills.join(' / ')}` : ''}）下无命中候选人，系统按规则直接终止后续 LLM 评估以节省算力。
                </p>
                <div className="mt-3 flex justify-center gap-2">
                  <button
                    type="button"
                    onClick={resetHardFilters}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[var(--accent)] px-3 py-1.5 text-[12px] font-semibold text-white hover:opacity-90"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>重置硬性条件</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setOnlyShowPassed(false)}
                    className="rounded-md border border-[#E5E6EB] bg-white px-3 py-1.5 text-[12px] font-medium text-[#1F2329] transition-colors hover:bg-[#F5F6F8]"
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
                    className={`w-full rounded-md border p-3 text-left transition-colors ${
                      isSelected
                        ? 'border-[var(--accent)] bg-[var(--accent-tint)]'
                        : 'border-[#E5E6EB] bg-white hover:bg-[#F7F8FA]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-start gap-2.5">
                        <span
                          aria-hidden="true"
                          className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold ${
                            isSelected
                              ? 'bg-[var(--accent)] text-white'
                              : 'bg-[#F0F1F3] text-[#4E5358]'
                          }`}
                        >
                          {candidate.name.slice(0, 1)}
                        </span>
                        <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-[11px] font-semibold text-[#8F959E]">
                            #{idx + 1}
                          </span>
                          <span className="text-[13px] font-semibold text-[#1F2329]">
                            {candidate.name}
                          </span>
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
                            <span className="rounded bg-[var(--accent-tint)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent)]">
                              HR 择优胜出
                            </span>
                          )}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#646A73]">
                          <span className="inline-flex items-center gap-1">
                            <GraduationCap className="h-3 w-3 text-[#8F959E]" />
                            {candidate.education} · {candidate.school}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Briefcase className="h-3 w-3 text-[#8F959E]" />
                            {candidate.years} 年经验
                          </span>
                        </div>
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        <div className="flex items-baseline justify-end gap-1 font-mono text-[17px] font-semibold text-[#1F2329] tabular-nums">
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
                          <span className="text-[11px] font-normal text-[#8F959E]">分</span>
                        </div>
                        <div className="font-mono text-[10px] text-[#8F959E] tabular-nums">
                          Rerank {candidate.retrieval.rerankScore.toFixed(2)}
                        </div>
                      </div>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#F0F1F3] pt-2 text-[11px]">
                      <span className="font-mono text-[#8F959E] tabular-nums">
                        Dense {candidate.retrieval.denseScore.toFixed(2)} · BM25{' '}
                        {candidate.retrieval.bm25Score.toFixed(2)} · RRF{' '}
                        {candidate.retrieval.rrfScore.toFixed(2)}
                      </span>
                      {hasNullDimension ? (
                        <span className="font-medium text-amber-700">含 null 保护维度</span>
                      ) : !passesHardFilter ? (
                        <span className="text-[#8F959E]">未过 SQL 硬性门槛</span>
                      ) : (
                        <span className="text-emerald-700">全维度已取证</span>
                      )}
                      <span className="inline-flex items-center gap-1 font-semibold text-[var(--accent)] lg:hidden">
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
        </section>

        {/* Right Column: Paper Evaluation Report + Original Document & MCP Audit */}
        <aside
          className={`min-w-0 border-t border-[#E5E6EB] lg:col-span-5 lg:h-full lg:overflow-y-auto lg:border-t-0 lg:border-l ${
            mobileTab === 'report' ? 'block' : 'hidden lg:block'
          }`}
        >
          {/* Tabs */}
          <div className="flex gap-1 border-b border-[#E5E6EB] bg-white p-2 lg:sticky lg:top-0 lg:z-10">
            <button
              type="button"
              onClick={() => setRightTab('report')}
              className={`flex min-h-[32px] flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-1 text-[12px] font-medium transition-colors ${
                rightTab === 'report'
                  ? 'bg-[var(--accent-tint)] text-[var(--accent)]'
                  : 'text-[#646A73] hover:bg-[#F5F6F8] hover:text-[#1F2329]'
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              <span>评估报告</span>
            </button>
            <button
              type="button"
              onClick={() => setRightTab('evidence')}
              className={`flex min-h-[32px] flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-1 text-[12px] font-medium transition-colors ${
                rightTab === 'evidence'
                  ? 'bg-[var(--accent-tint)] text-[var(--accent)]'
                  : 'text-[#646A73] hover:bg-[#F5F6F8] hover:text-[#1F2329]'
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              <span>原件溯源</span>
            </button>
            <button
              type="button"
              onClick={() => setRightTab('mcp')}
              className={`flex min-h-[32px] flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-1 text-[12px] font-medium transition-colors ${
                rightTab === 'mcp'
                  ? 'bg-[var(--accent-tint)] text-[var(--accent)]'
                  : 'text-[#646A73] hover:bg-[#F5F6F8] hover:text-[#1F2329]'
              }`}
            >
              <Lock className="h-3.5 w-3.5" />
              <span>MCP 审计</span>
              <span className="rounded bg-[#F5F6F8] px-1.5 py-0.5 font-mono text-[10px] text-[#646A73]">
                {MCP_AUDIT_LOGS.length}
              </span>
            </button>
          </div>

          {rightTab === 'report' ? (
            selectedRow && selectedCandidate ? (
              <div className="p-4">
                <div className="mb-3 flex items-center justify-between border-b border-[#E5E6EB] pb-2.5 lg:hidden">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileTab('list');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="inline-flex min-h-[32px] items-center gap-1.5 rounded-md border border-[#E5E6EB] bg-white px-2.5 py-1 text-[12px] font-medium text-[#1F2329]"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>返回列表</span>
                  </button>
                  <span className="font-mono text-[11px] text-[#8F959E]">可回溯评估报告</span>
                </div>

                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E5E6EB] pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-[15px] font-semibold text-[#1F2329]">
                        {selectedCandidate.name}
                      </h3>
                      <span
                        className={`rounded px-2 py-0.5 text-[11px] font-semibold ${badgeClass(selectedRow.finalBadge)}`}
                      >
                        {selectedRow.finalBadge}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[12px] text-[#646A73]">
                      {selectedCandidate.title} · 综合置信度{' '}
                      <span className="font-mono font-semibold text-[#1F2329] tabular-nums">
                        {Math.round(selectedRow.evalData.overallConfidence * 100)}%
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleDeleteCandidate(selectedCandidate)}
                      className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-[#E5E6EB] bg-white px-2.5 py-1 text-[12px] font-medium text-rose-600 transition-colors hover:bg-rose-50"
                      title="删除材料并级联清理 Milvus 向量"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>删档清向量</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleCopyMarkdownReport}
                      className="inline-flex min-h-[32px] items-center gap-1.5 rounded-md border border-[#E5E6EB] bg-white px-2.5 py-1 text-[12px] font-medium text-[#1F2329] transition-colors hover:bg-[#F5F6F8]"
                    >
                      <ClipboardCopy className="h-3.5 w-3.5 text-[var(--accent)]" />
                      <span>复制 Markdown 报告</span>
                    </button>
                  </div>
                </div>

                {/* Recommendation & Risks */}
                <div className="mt-3 rounded-md bg-[#F7F8FA] p-3 text-[12px] leading-relaxed text-[#4E5358]">
                  <div className="font-semibold text-[#1F2329]">可回溯综合推荐结论</div>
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
                <div className="mt-4 space-y-2.5">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="font-semibold text-[#1F2329]">
                      分维度并行 Subagent 取证结果
                    </span>
                    <span className="text-[11px] text-[#8F959E]">
                      点击引用徽标可定位原件原文
                    </span>
                  </div>

                  {selectedRow.evalData.dimensions.map((dimEval) => {
                    const def = currentJd.dimensions.find((d) => d.id === dimEval.dimensionId);
                    const meta = dimStatusMeta(dimEval.status);

                    return (
                      <div
                        key={dimEval.dimensionId}
                        className="rounded-md border border-[#E5E6EB] p-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[12px] font-semibold text-[#1F2329]">
                              {def?.name ?? dimEval.dimensionId}
                            </span>
                            <span
                              className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${meta.cls}`}
                            >
                              {meta.label}
                            </span>
                            {dimEval.fallbackTriggered && (
                              <span className="rounded bg-[#F5F6F8] px-1.5 py-0.5 font-mono text-[10px] text-[#646A73]">
                                单分支降级隔离
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2 font-mono text-[12px] tabular-nums">
                            <span className="text-[11px] text-[#8F959E]">
                              {dimEval.subagentLatencyMs}ms
                            </span>
                            {dimEval.score === null ? (
                              <span className="rounded bg-amber-100 px-2 py-0.5 font-semibold text-amber-800">
                                null
                              </span>
                            ) : (
                              <span className="font-semibold text-[#1F2329]">
                                {dimEval.score} 分
                              </span>
                            )}
                          </div>
                        </div>

                        <p className="mt-1.5 text-[12px] leading-relaxed text-[#4E5358]">
                          {dimEval.summary}
                        </p>

                        {dimEval.riskNote && (
                          <div className="mt-2 flex items-start gap-1.5 rounded bg-amber-50/80 px-2.5 py-1.5 text-[11px] text-amber-800">
                            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                            <span>{dimEval.riskNote}</span>
                          </div>
                        )}

                        {/* Inline Evidence Quote Expansion + Clickable Locate Badges */}
                        {dimEval.evidenceRefs.length > 0 && (
                          <div className="mt-2 space-y-1.5">
                            {dimEval.evidenceRefs.map((ref) => (
                              <blockquote
                                key={`q-${ref.chunkId}`}
                                className={`rounded-r-md border-l-2 px-2.5 py-1.5 text-[11px] leading-relaxed ${
                                  ref.matchType === 'conflict_detected'
                                    ? 'border-rose-400 bg-rose-50/50 text-rose-900'
                                    : 'border-[var(--accent-line)] bg-[#F7F8FA] text-[#4E5358]'
                                }`}
                              >
                                “{ref.quote}”
                              </blockquote>
                            ))}
                          </div>
                        )}

                        {/* Clickable Evidence Badges + Inline HITL Trigger for null */}
                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {dimEval.evidenceRefs.length === 0 ? (
                              <span className="text-[11px] italic text-[#8F959E]">
                                未检索到直接原文佐证
                              </span>
                            ) : (
                              dimEval.evidenceRefs.map((ref) => {
                                const isActive = activeChunkId === ref.chunkId;
                                return (
                                  <button
                                    key={ref.chunkId}
                                    type="button"
                                    onClick={() => handleLocateEvidence(ref.chunkId)}
                                    className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[11px] font-medium transition-colors ${
                                      isActive
                                        ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                                        : ref.matchType === 'conflict_detected'
                                          ? 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                                          : 'border-[#E5E6EB] bg-white text-[var(--accent)] hover:bg-[var(--accent-tint)]'
                                    }`}
                                  >
                                    <FileText className="h-3 w-3" />
                                    <span>
                                      定位原件 P{ref.page} · {ref.chunkId}
                                    </span>
                                  </button>
                                );
                              })
                            )}
                          </div>

                          {(dimEval.status === 'missing_evidence' ||
                            dimEval.status === 'conflict') && (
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
                              className="inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 transition-colors hover:bg-amber-100"
                            >
                              <Zap className="h-3 w-3 text-amber-600" />
                              <span>人工补证核验</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="p-6 text-center text-[12px] text-[#8F959E]">
                当前没有可展示的候选人评估报告。
              </div>
            )
          ) : rightTab === 'evidence' ? (
            selectedCandidate ? (
              <div className="p-4">
                {/* Document Version Metadata */}
                <div className="rounded-md bg-[#F7F8FA] p-3 text-[11px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#1F2329]">
                      {selectedCandidate.name} · 简历解析原件
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-mono font-semibold text-emerald-700 ring-1 ring-emerald-200">
                        {selectedCandidate.resumeDoc.docVersion}
                      </span>
                      <button
                        type="button"
                        onClick={() => setPdfPreviewOpen(true)}
                        className="inline-flex items-center gap-1 rounded border border-[#E5E6EB] bg-white px-2 py-0.5 font-medium text-[var(--accent)] hover:bg-[var(--accent-tint)]"
                      >
                        <Eye className="h-3 w-3" />
                        <span>预览 A4 原件</span>
                      </button>
                    </div>
                  </div>
                  <div className="mt-1.5 space-y-0.5 font-mono text-[10px] text-[#8F959E]">
                    <div className="truncate">MinIO: {selectedCandidate.resumeDoc.minioKey}</div>
                    <div>
                      解析器：{selectedCandidate.resumeDoc.parsedBy} · SHA256:{' '}
                      {selectedCandidate.resumeDoc.sha256}
                    </div>
                  </div>
                </div>

                {/* Original Document Pages */}
                <div className="mt-3 space-y-3">
                  {selectedCandidate.resumeDoc.pages.map((page) => (
                    <div
                      key={page.pageNumber}
                      className="rounded-md bg-[#F7F8FA] p-3"
                    >
                      <div className="mb-2 flex items-center justify-between border-b border-[#E5E6EB] pb-1.5 text-[11px]">
                        <span className="font-mono font-semibold text-[#4E5358]">
                          PAGE {page.pageNumber} / {selectedCandidate.resumeDoc.totalPages}
                        </span>
                        <span className="text-[#8F959E]">可信证据坐标映射</span>
                      </div>

                      <div className="space-y-2">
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
                              className={`cursor-pointer rounded-md p-3 text-xs transition-colors ${
                                isFlashing ? 'chunk-flash ' : ''
                              }${
                                isFocused
                                  ? isConflict
                                    ? 'bg-rose-50/80 ring-1 ring-rose-300'
                                    : 'bg-[var(--accent-tint)] ring-1 ring-[var(--accent-line)]'
                                  : isConflict
                                    ? 'bg-rose-50/40 ring-1 ring-rose-200/70 hover:bg-rose-50/70'
                                    : 'bg-white ring-1 ring-[#E5E6EB] hover:bg-[#F7F8FA]'
                              }`}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-1">
                                <span className="text-[11px] font-semibold text-[#1F2329]">
                                  {chunk.section}
                                </span>
                                <span className="font-mono text-[10px] text-[#8F959E]">
                                  {chunk.chunkId} · bbox[{chunk.bbox.join(',')}]
                                </span>
                              </div>
                              <p className="mt-1.5 leading-relaxed text-[#4E5358]">{chunk.text}</p>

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
              <div className="p-6 text-center text-[12px] text-[#8F959E]">
                当前硬性预筛为空集，流程早停，未拉取候选人 PDF 原件。
              </div>
            )
          ) : (
              <div className="p-4">
                <div className="rounded-md bg-[#F7F8FA] p-3 text-[11px] text-[#4E5358]">
                  <div className="font-semibold text-[#1F2329]">
                    MCP Streamable HTTP 只读安全审计
                  </div>
                  <p className="mt-1">
                    所有岗位、候选人、档案工具收敛为只读能力；身份仅取自 Token，越权统一返回 404，审计日志严格脱敏不落原文。
                  </p>
                </div>

                <div className="mt-3 space-y-2">
                  {MCP_AUDIT_LOGS.map((log) => {
                    const is404 = log.httpStatus === 404;
                    return (
                      <div
                        key={log.id}
                        className={`rounded-md p-3 text-xs ${
                          is404 ? 'bg-rose-50/50 ring-1 ring-rose-200/70' : 'bg-[#F7F8FA]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-semibold text-[#1F2329]">
                            {log.toolName}
                          </span>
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
                            <span className="text-[#8F959E] tabular-nums">{log.latencyMs}ms</span>
                          </div>
                        </div>
                        <div className="mt-1 font-mono text-[11px] text-[#8F959E]">
                          {log.timestamp} · {log.scope}
                        </div>
                        <p className="mt-1.5 text-[11px] text-[#4E5358]">{log.note}</p>
                        <div className="mt-2 flex flex-wrap gap-1.5 font-mono text-[10px]">
                          <span className="rounded bg-white px-1.5 py-0.5 text-[#646A73] ring-1 ring-[#E5E6EB]">
                            TokenIdentityOnly: true
                          </span>
                          <span className="rounded bg-white px-1.5 py-0.5 text-[#646A73] ring-1 ring-[#E5E6EB]">
                            RawTextRedacted: true
                          </span>
                          <span className="rounded bg-white px-1.5 py-0.5 text-[#646A73] ring-1 ring-[#E5E6EB]">
                            Circuit: {log.circuitState}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
          )}
        </aside>
      </div>

      {/* LangGraph Trace Drawer */}
      {traceOpen && (
        <div
          onClick={() => {
            setTraceOpen(false);
            setTraceRunning(false);
          }}
          className="fixed inset-0 z-50 flex justify-end bg-[#1F2329]/25"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="LangGraph 决策主图执行追踪"
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-xl flex-col border-l border-[#E5E6EB] bg-white"
          >
            <div className="flex items-center justify-between gap-3 border-b border-[#E5E6EB] px-5 py-4">
              <div className="flex min-w-0 items-center gap-2">
                <Activity className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-[#1F2329]">
                    LangGraph 决策主图执行追踪（Trace）
                  </h3>
                  <p className="text-[11px] text-[#646A73]">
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
                aria-label="关闭执行追踪"
                className="shrink-0 rounded-md p-1 text-[#8F959E] transition-colors hover:bg-[#F5F6F8] hover:text-[#4E5358]"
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
                    className={`rounded-xl p-4 ${
                      isWarn ? 'bg-amber-50/50 ring-1 ring-amber-200/70' : 'surface-panel'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {isWarn ? (
                          <AlertTriangle className="h-4 w-4 text-amber-600" />
                        ) : (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        )}
                        <span className="text-xs font-semibold text-[#1F2329]">{step.title}</span>
                      </div>
                      <span className="font-mono text-[11px] text-[#646A73] tabular-nums">
                        {step.durationMs}ms
                      </span>
                    </div>

                    <div className="mt-1 font-mono text-[10px] text-[#8F959E]">
                      node: {step.nodeName}
                    </div>
                    <p className="mt-1.5 text-xs text-[#4E5358]">{step.summary}</p>

                    <ul className="mt-2 space-y-1">
                      {step.details.map((d) => (
                        <li key={d} className="text-[11px] text-[#646A73]">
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
                                : 'bg-[#F7F8FA] text-[#4E5358]'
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
                <div className="flex items-center gap-2 rounded-md border border-[#E5E6EB] bg-[#F7F8FA] px-3.5 py-2.5 text-xs font-medium text-[var(--accent)]">
                  <Sparkles className="h-4 w-4 animate-spin" />
                  <span>正在执行下一个 StateGraph 节点...</span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-[#E5E6EB] bg-[#F7F8FA] px-5 py-3">
              <button
                type="button"
                onClick={runLangGraphTrace}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E6EB] bg-white px-3 py-1.5 text-xs font-medium text-[#4E5358] hover:bg-[#F5F6F8]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>重新回放链路</span>
              </button>
              <button
                type="button"
                onClick={() => setTraceOpen(false)}
                className="rounded-md bg-[var(--accent)] px-4 py-1.5 text-xs font-semibold text-white hover:opacity-90"
              >
                完成查看
              </button>
            </div>
          </div>
        </div>
      )}

      {/* HITL Checkpoint Interrupt Modal */}
      {hitlOpen && (
        <div
          onClick={() => setHitlOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2329]/30 p-4"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="LangGraph HITL 中断澄清"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-lg border border-[#E5E6EB] bg-white"
          >
            <div className="flex items-center justify-between gap-3 border-b border-[#E5E6EB] px-5 py-3.5">
              <div className="flex min-w-0 items-center gap-2">
                <Zap className="h-4 w-4 shrink-0 text-amber-600" />
                <h3 className="text-sm font-semibold text-[#1F2329]">
                  LangGraph HITL 中断澄清（Checkpoint 挂起）
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setHitlOpen(false)}
                aria-label="关闭澄清窗口"
                className="shrink-0 rounded p-1 text-[#8F959E] transition-colors hover:bg-[#F5F6F8] hover:text-[#4E5358]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 p-5 text-xs">
              <div className="rounded-md border border-[#E5E6EB] bg-[#F7F8FA] px-3 py-2 font-mono text-[11px] text-[#646A73]">
                <div>checkpoint_id: {currentJd.hitlScenario.checkpointId}</div>
                <div>thread_id: {currentJd.hitlScenario.threadId}</div>
                <div>interrupt_node: {currentJd.hitlScenario.triggerNode}</div>
              </div>

              <div className="font-semibold text-[#1F2329]">{currentJd.hitlScenario.question}</div>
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
                          ? 'border-[var(--accent)] bg-[var(--accent-tint)] ring-1 ring-[var(--accent-line)]'
                          : 'border-[#E5E6EB] hover:border-[#D0D3D6]'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <input
                          type="radio"
                          name="hitl-opt"
                          checked={checked}
                          onChange={() => setHitlSelectedOpt(opt.id)}
                          className="mt-0.5 accent-[var(--accent)]"
                        />
                        <div>
                          <div className="font-semibold text-[#1F2329]">{opt.label}</div>
                          <div className="mt-0.5 text-[11px] text-[#646A73]">{opt.description}</div>
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col-reverse gap-2 border-t border-[#E5E6EB] bg-[#F7F8FA] px-5 py-3 sm:flex-row sm:items-center sm:justify-end">
              <button
                type="button"
                onClick={() => setHitlOpen(false)}
                className="btn-secondary w-full text-xs sm:w-auto"
              >
                取消
              </button>
              <button
                type="button"
                disabled={hitlResuming}
                aria-busy={hitlResuming}
                onClick={handleConfirmHitl}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-[var(--accent)] px-4 py-1.5 text-xs font-semibold text-white transition-all hover:opacity-90 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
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
        <div
          onClick={() => setNullModalTarget(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2329]/30 p-4"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="HITL 补充证据与人工定级"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-lg border border-[#E5E6EB] bg-white"
          >
            <div className="flex items-center justify-between gap-3 border-b border-[#E5E6EB] px-5 py-3.5">
              <div className="flex min-w-0 items-center gap-2">
                <Zap className="h-4 w-4 shrink-0 text-amber-600" />
                <h3 className="text-sm font-semibold text-[#1F2329]">
                  HITL 补充证据与人工定级（{nullModalTarget.candidateName} · {nullModalTarget.dimName}）
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setNullModalTarget(null)}
                aria-label="关闭人工定级窗口"
                className="shrink-0 rounded p-1 text-[#8F959E] transition-colors hover:bg-[#F5F6F8] hover:text-[#4E5358]"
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
                <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-[#E5E6EB] p-2.5 hover:bg-[#F7F8FA]">
                  <input
                    type="radio"
                    name="null-ruling"
                    checked={nullRuling === 'supplement'}
                    onChange={() => setNullRuling('supplement')}
                    className="accent-[var(--accent)]"
                  />
                  <div>
                    <div className="font-semibold text-[#1F2329]">补充有效证据并赋值</div>
                    <div className="text-[11px] text-[#646A73]">
                      通过面试追问或材料核验补齐证据，取消 null 保护并重算总分
                    </div>
                  </div>
                </label>

                <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-[#E5E6EB] p-2.5 hover:bg-[#F7F8FA]">
                  <input
                    type="radio"
                    name="null-ruling"
                    checked={nullRuling === 'confirm_conflict'}
                    onChange={() => setNullRuling('confirm_conflict')}
                    className="accent-[var(--accent)]"
                  />
                  <div>
                    <div className="font-semibold text-[#1F2329]">确认存在冲突/不足 · 降权处理（65 分）</div>
                    <div className="text-[11px] text-[#646A73]">
                      经人工确认后按保守分值计入总分，并在报告中保留风险备注
                    </div>
                  </div>
                </label>
              </div>

              {nullRuling === 'supplement' && (
                <div>
                  <div className="mb-1 flex items-center justify-between font-semibold text-[#4E5358]">
                    <span>人工核验后维度得分</span>
                    <span className="font-mono text-[var(--accent)]">{nullScoreInput} 分</span>
                  </div>
                  <input
                    type="range"
                    min={60}
                    max={95}
                    step={1}
                    value={nullScoreInput}
                    onChange={(e) => setNullScoreInput(Number(e.target.value))}
                    className="h-1.5 w-full cursor-pointer accent-[var(--accent)]"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block font-semibold text-[#4E5358]">
                  人工补充证据 / 核验说明（写入 Checkpoint 审计）
                </label>
                <textarea
                  rows={3}
                  value={nullNoteInput}
                  onChange={(e) => setNullNoteInput(e.target.value)}
                  placeholder="请输入电话核验或一面追问补充的真实依据..."
                  className="w-full rounded-md border border-[#E5E6EB] p-2.5 text-xs text-[#1F2329] outline-none focus:border-[var(--accent)]"
                />
              </div>
            </div>

            <div className="flex flex-col-reverse gap-2 border-t border-[#E5E6EB] bg-[#F7F8FA] px-5 py-3 sm:flex-row sm:items-center sm:justify-end">
              <button
                type="button"
                onClick={() => setNullModalTarget(null)}
                className="btn-secondary w-full text-xs sm:w-auto"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleConfirmNullSupplement}
                className="btn-primary w-full text-xs sm:w-auto"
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
        <div
          onClick={() => setTieBreakerModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2329]/30 p-4"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="HITL 候选人分差接近择优"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-lg border border-[#E5E6EB] bg-white"
          >
            <div className="flex items-center justify-between gap-3 border-b border-[#E5E6EB] px-5 py-3.5">
              <div className="flex min-w-0 items-center gap-2">
                <Scale className="h-4 w-4 shrink-0 text-amber-600" />
                <h3 className="text-sm font-semibold text-[#1F2329]">
                  HITL 候选人分差接近择优（分差 {closeScorePair.diff} 分）
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setTieBreakerModalOpen(false)}
                aria-label="关闭择优窗口"
                className="shrink-0 rounded p-1 text-[#8F959E] transition-colors hover:bg-[#F5F6F8] hover:text-[#4E5358]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 p-5 text-xs">
              <p className="text-[#646A73]">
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
                          ? 'border-[var(--accent)] bg-[var(--accent-tint)] ring-1 ring-[var(--accent-line)]'
                          : 'border-[#E5E6EB] hover:border-[#D0D3D6]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <input
                            type="radio"
                            name="tie-winner"
                            checked={selected}
                            onChange={() => setTieWinnerId(row.candidate.id)}
                            className="accent-[var(--accent)]"
                          />
                          <span className="text-sm font-semibold text-[#1F2329]">
                            {row.candidate.name}
                          </span>
                        </div>
                        <span className="font-mono font-semibold text-[var(--accent)]">
                          {row.finalScore} 分
                        </span>
                      </div>
                      <div className="mt-1.5 text-[11px] text-[#646A73]">
                        {row.candidate.education} · {row.candidate.years} 年 · {row.finalBadge}
                      </div>
                      <p className="mt-1.5 line-clamp-3 text-[11px] text-[#4E5358]">
                        {row.evalData.recommendation}
                      </p>
                    </label>
                  );
                })}
              </div>

              <div>
                <label className="mb-1 block font-semibold text-[#4E5358]">择优拍板理由</label>
                <input
                  type="text"
                  value={tieReasonInput}
                  onChange={(e) => setTieReasonInput(e.target.value)}
                  className="w-full rounded-md border border-[#E5E6EB] px-3 py-1.5 text-xs text-[#1F2329] outline-none focus:border-[var(--accent)]"
                />
              </div>
            </div>

            <div className="flex flex-col-reverse gap-2 border-t border-[#E5E6EB] bg-[#F7F8FA] px-5 py-3 sm:flex-row sm:items-center sm:justify-end">
              <button
                type="button"
                onClick={() => setTieBreakerModalOpen(false)}
                className="btn-secondary w-full text-xs sm:w-auto"
              >
                暂不决定
              </button>
              <button
                type="button"
                onClick={handleConfirmTieBreaker}
                className="btn-primary w-full text-xs sm:w-auto"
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
        <div
          onClick={() => {
            setQueryHitlOpen(false);
            setEvalStage('done');
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2329]/30 p-4"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="模糊需求 HITL 中断澄清"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-lg border border-[#E5E6EB] bg-white"
          >
            <div className="flex items-center justify-between gap-3 border-b border-[#E5E6EB] bg-amber-50/60 px-5 py-3.5">
              <div className="flex min-w-0 items-center gap-2">
                <Zap className="h-4 w-4 shrink-0 text-amber-600" />
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-[#1F2329]">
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
                aria-label="关闭澄清窗口"
                className="shrink-0 rounded p-1 text-[#8F959E] transition-colors hover:bg-white/60 hover:text-[#4E5358]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3.5 p-5 text-xs">
              <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3 text-amber-900">
                您输入的「<strong>{hrQueryInput}</strong>」缺少明确的<strong>工作年限</strong>与<strong>必选技术栈</strong>，无法直接生成安全的参数化 SQL 预筛条件。请先澄清以下口径，确认后将从 Checkpoint 恢复执行：
              </div>

              <div>
                <label className="mb-1 block font-semibold text-[#4E5358]">1. 目标岗位方向</label>
                <select
                  value={clarifyJdId}
                  onChange={(e) => {
                    const jd = JOB_DESCRIPTIONS.find((j) => j.id === e.target.value) ?? JOB_DESCRIPTIONS[0];
                    setClarifyJdId(jd.id);
                    setClarifyYears(jd.minYears);
                    setClarifySkills(jd.requiredSkills);
                  }}
                  className="w-full rounded-md border border-[#E5E6EB] bg-white px-3 py-1.5 text-xs text-[#1F2329]"
                >
                  {JOB_DESCRIPTIONS.map((jd) => (
                    <option key={jd.id} value={jd.id}>
                      {jd.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-[#4E5358]">2. 最低工作年限要求</label>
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
                          ? 'border-[var(--accent)] bg-[var(--accent-tint)] text-[var(--accent)]'
                          : 'border-[#E5E6EB] text-[#646A73] hover:bg-[#F7F8FA]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-[#4E5358]">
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
                            ? 'bg-[var(--accent)] text-white'
                            : 'border border-[#E5E6EB] bg-[#F7F8FA] text-[#646A73]'
                        }`}
                      >
                        {sk}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex flex-col-reverse gap-2 border-t border-[#E5E6EB] bg-[#F7F8FA] px-5 py-3 sm:flex-row sm:items-center sm:justify-end">
              <button
                type="button"
                onClick={() => {
                  setQueryHitlOpen(false);
                  setEvalStage('done');
                }}
                className="btn-secondary w-full text-xs sm:w-auto"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleConfirmQueryClarification}
                className="btn-primary w-full text-xs sm:w-auto"
              >
                <Check className="h-3.5 w-3.5" />
                <span>确认口径并恢复 Checkpoint 执行</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Empty Hard-Filter Early-Stop Feedback Modal */}
      <FeedbackModal
        open={emptyFilterModalOpen}
        tone="warning"
        title="准入筛选未命中候选人（评估已自动早停）"
        description={`当前筛选口径（${minEdu === '全部' ? '学历不限' : `${minEdu}及以上`} · ≥ ${minYears} 年经验${
          requiredSkills.length > 0 ? ` · 必备 ${requiredSkills.join(' / ')}` : ''
        }）在人才库中命中 0 人，系统已自动终止后续多维评估以节约计算资源。`}
        primaryLabel="重置为岗位默认门槛"
        onPrimary={() => {
          resetHardFilters();
          setEmptyFilterModalOpen(false);
        }}
        secondaryLabel="保留条件"
        onClose={() => setEmptyFilterModalOpen(false)}
      />

      {/* System Architecture & Evaluation Benchmarks Drawer */}
      <ArchSpecDrawer
        open={archDrawerOpen}
        onClose={() => setArchDrawerOpen(false)}
        title="智聘人才决策系统 · 架构与评测基线"
        subtitle="LangGraph 多智能体并行取证 + 四存储职责分离"
        metrics={[
          { value: '92.6%', label: 'Top-10 候选人召回率', note: '320 条 Golden Dataset 实测' },
          { value: '94.2%', label: '结构化条件抽取准确率', note: 'Pydantic Query Plan 校验' },
          { value: '96.3%', label: '推荐结论引用支持率', note: '原文连续匹配 + 版本坐标核验' },
          { value: '100%', label: '跨租户越权拦截率', note: 'MCP 只读工具统一 404 隔离' },
        ]}
        sections={[
          {
            title: '四存储职责分离与三段幂等入库',
            badge: 'Storage',
            items: [
              'PostgreSQL：持久化结构化事实、定级结论与文档版本号（docVersion）',
              'MinIO：归档原始 PDF 简历与 MinerU 版面结构树产物',
              'Redis：承载异步解析队列与三段入库幂等锁',
              'Milvus：专司稠密向量召回，删档时级联清理向量防止脏召回',
            ],
          },
          {
            title: 'LangGraph 状态机与可信证据协议',
            badge: 'LangGraph + MCP',
            items: [
              '业务 State 与只读 Runtime Context 隔离，按候选人 × 维度 Send() 并行派发 Subagent',
              '单分支超时或证据缺失仅在分支内降级为 null，不阻塞全局决策主图',
              'Checkpoint 持久化支持模糊需求澄清、分差 ≤3 分人工择优与局部重算',
            ],
          },
        ]}
        extraContent={
          <div className="surface-panel p-4 text-xs">
            <div className="font-semibold text-[#1F2329]">当前岗位参数化预筛与混合检索管道</div>
            <p className="mt-1 text-[11px] text-[#646A73]">
              字段白名单 + SQLAlchemy 参数化预筛（模型不直接拼写 SQL）→ Dense + BM25 双路 RRF(k=60) → Cross-Encoder 精排
            </p>
            <pre className="code-surface mt-2 overflow-x-auto p-2.5 font-mono text-[10px]">
              {currentJd.queryPlanSummary.sqlTemplate}
            </pre>
            <div className="mt-2 font-mono text-[10px] text-[#646A73]">
              实时参数：edu &gt;= &quot;{minEdu}&quot; · years &gt;= {minYears} · skills @&gt;{' '}
              {JSON.stringify(requiredSkills)}
            </div>
          </div>
        }
      />

      {/* Resume Upload & 3-Stage Ingestion Modal */}
      <ResumeUploadModal
        open={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
        onCandidateAdded={handleCandidateAdded}
      />

      {/* A4 PDF Resume Original Modal */}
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
