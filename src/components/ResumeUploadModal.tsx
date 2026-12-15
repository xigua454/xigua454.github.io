import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Database,
  FileUp,
  Loader2,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import {
  JOB_DESCRIPTIONS,
  type CandidateProfile,
  type EducationLevel,
  type ResumeChunk,
} from '../data/talentEvalData';
import { useOverlay } from '../hooks/useOverlay';

interface ResumeUploadModalProps {
  open: boolean;
  onClose: () => void;
  onCandidateAdded: (candidate: CandidateProfile) => void;
}

const INGESTION_STAGES = [
  {
    id: 'minio',
    label: '1. MinIO 原件归档与 SHA-256 去重',
    detail: '生成不可变对象键与 docVersion=v1.0，防止跨版本幽灵引用',
  },
  {
    id: 'redis-mineru',
    label: '2. Redis 异步调度 + MinerU 结构化切块',
    detail: '按版面标题树拆分为带 bbox 坐标的连续 Chunk 片段',
  },
  {
    id: 'pg-milvus',
    label: '3. PostgreSQL 事实入库 + Milvus 向量化索引',
    detail: '三段幂等写入完成，可立即参与 SQL 预筛与双路 RRF 召回',
  },
];

const SAMPLE_PRESET = {
  name: '王宇轩',
  title: '资深 AI Agent 与 RAG 系统工程师',
  city: '北京',
  education: '硕士' as EducationLevel,
  school: '北京航空航天大学 · 软件工程',
  years: 3.2,
  skillsText: 'Python, FastAPI, LangGraph, RAG, PostgreSQL, Milvus, Redis',
  rawText:
    '• 负责企业级多智能体编排与可信 RAG 平台搭建，基于 LangGraph 实现动态任务分发、Checkpoint 断点恢复与单分支降级隔离。\n' +
    '• 设计复合检索引擎：使用 Pydantic Query Plan 拆解结构化筛选条件，结合 Milvus 稠密向量与 BM25 双路召回及 Cross-Encoder 精排。\n' +
    '• 主导 PostgreSQL + MinIO + Redis + Milvus 四存储职责分离与三段幂等入库流水线，支撑千份级 PDF 简历分钟级解析与证据溯源。',
};

export const ResumeUploadModal: React.FC<ResumeUploadModalProps> = ({
  open,
  onClose,
  onCandidateAdded,
}) => {
  const [fileName, setFileName] = useState<string>('');
  const [name, setName] = useState<string>('王宇轩');
  const [education, setEducation] = useState<EducationLevel>('硕士');
  const [years, setYears] = useState<number>(3.2);
  const [skillsText, setSkillsText] = useState<string>(SAMPLE_PRESET.skillsText);
  const [rawText, setRawText] = useState<string>(SAMPLE_PRESET.rawText);

  const [ingesting, setIngesting] = useState(false);
  const [stageIndex, setStageIndex] = useState(0);
  const ingestionTimers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => () => ingestionTimers.current.forEach(clearTimeout), []);

  useEffect(() => {
    if (!open) {
      ingestionTimers.current.forEach(clearTimeout);
      ingestionTimers.current = [];
      setIngesting(false);
      setStageIndex(0);
    }
  }, [open]);

  useOverlay(open, onClose, !ingesting);

  if (!open) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const baseName = file.name.replace(/\.[^.]+$/, '').replace(/[_-]?简历.*$/i, '').trim();
    if (baseName && baseName.length <= 12) {
      setName(baseName);
    }

    if (file.name.endsWith('.txt') || file.name.endsWith('.md')) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string' && reader.result.trim()) {
          setRawText(reader.result.trim().slice(0, 1200));
        }
      };
      reader.readAsText(file, 'utf-8');
    } else {
      setRawText(
        `• 已从文件「${file.name}」提取结构化履历文本：\n` +
          SAMPLE_PRESET.rawText,
      );
    }
  };

  const applySamplePreset = () => {
    setFileName('王宇轩_AI_Agent工程师_简历.pdf');
    setName(SAMPLE_PRESET.name);
    setEducation(SAMPLE_PRESET.education);
    setYears(SAMPLE_PRESET.years);
    setSkillsText(SAMPLE_PRESET.skillsText);
    setRawText(SAMPLE_PRESET.rawText);
  };

  const handleStartIngestion = () => {
    if (!name.trim()) return;
    setIngesting(true);
    setStageIndex(0);

    ingestionTimers.current = [
      setTimeout(() => setStageIndex(1), 450),
      setTimeout(() => setStageIndex(2), 900),
      setTimeout(() => {
      const skills = skillsText
        .split(/[,，\s]+/)
        .map((s) => s.trim())
        .filter(Boolean);

      const idSuffix = Date.now().toString(36).slice(-4);
      const candId = `cand-upload-${idSuffix}`;
      const chunkPrefix = `up_${idSuffix}`;

      const paragraphs = rawText
        .split(/\n+/)
        .map((p) => p.trim())
        .filter(Boolean)
        .slice(0, 4);

      const chunks: ResumeChunk[] = (paragraphs.length > 0 ? paragraphs : [SAMPLE_PRESET.rawText]).map(
        (text, idx) => ({
          chunkId: `${chunkPrefix}_c${idx + 1}`,
          page: 1,
          section: idx === 0 ? '入库解析片段 · 核心经历' : `入库解析片段 · 工程实践 ${idx + 1}`,
          bbox: [48, 110 + idx * 92, 540, 190 + idx * 92],
          highlightType: 'positive',
          text,
        }),
      );

      const hasAgentStack = skills.some((s) =>
        ['LangGraph', 'RAG', 'Python', 'FastAPI'].includes(s),
      );
      const hasJavaStack = skills.some((s) => ['Java', 'SpringBoot', 'MySQL'].includes(s));

      const byJd: CandidateProfile['byJd'] = {};
      for (const jd of JOB_DESCRIPTIONS) {
        const isJavaJd = jd.id === 'jd-java-dist';
        const baseScore = isJavaJd ? (hasJavaStack ? 84 : 58) : hasAgentStack ? 90 : 72;

        byJd[jd.id] = {
          badge: baseScore >= 85 ? '强推荐' : '重点复核',
          overallConfidence: 0.91,
          recommendation: `新入库候选人「${name.trim()}」已完成 MinIO 归档、MinerU 切块与 Milvus 索引，具备 ${years} 年经验与 ${skills.slice(0, 4).join('/')} 技能背景。`,
          riskItems: isJavaJd && !hasJavaStack ? ['新入库简历缺少 Java 核心技术栈描述'] : [],
          dimensions: jd.dimensions.map((dim, idx) => {
            const targetChunk = chunks[idx % chunks.length];
            const isLast = idx === jd.dimensions.length - 1;
            if (!isJavaJd && isLast) {
              return {
                dimensionId: dim.id,
                status: 'missing_evidence',
                score: null,
                confidence: 0.6,
                summary:
                  '新上传简历暂未提供量化评测数据集指标，依据可信证据协议记为「证据不足（null）」，支持直接点击 HITL 补充核验。',
                proEvidence: [],
                riskNote: '证据不足（Missing Evidence）：可通过本维度「HITL 补充证据」人工录入追问结果。',
                evidenceRefs: [],
                subagentLatencyMs: 320,
              };
            }
            return {
              dimensionId: dim.id,
              status: 'matched',
              score: Math.min(95, Math.max(60, baseScore + (idx === 0 ? 2 : -idx))),
              confidence: 0.9,
              summary: `从入库片段 ${targetChunk.chunkId} 提取到「${dim.name}」相关工程描述，已完成原文连续匹配核验。`,
              proEvidence: [`命中技能：${skills.slice(0, 3).join(' · ')}`],
              evidenceRefs: [
                {
                  chunkId: targetChunk.chunkId,
                  page: 1,
                  quote: targetChunk.text,
                  matchType: 'exact_continuous',
                  confidence: 0.92,
                },
              ],
              subagentLatencyMs: 280 + idx * 35,
            };
          }),
        };
      }

      const newCandidate: CandidateProfile = {
        id: candId,
        name: name.trim(),
        title: `${skills.slice(0, 2).join(' / ') || 'AI Agent'} 工程师（新入库）`,
        city: '北京',
        education,
        school: '上传简历解析入库',
        years,
        skills,
        retrieval: {
          sqlPrefilterPass: true,
          denseScore: 0.89,
          bm25Score: 0.84,
          rrfScore: 0.9,
          rerankScore: 0.92,
        },
        byJd,
        resumeDoc: {
          docId: `doc_${candId}`,
          docVersion: 'v1.0-ingested',
          sha256: `up${idSuffix}9e1b...7f20`,
          minioKey: `s3://talent-resumes/2026/12/${fileName || `${name.trim()}.pdf`}`,
          parsedBy: 'MinerU 1.3.2 (OCR + Layout Tree)',
          totalPages: 1,
          pages: [
            {
              pageNumber: 1,
              chunks,
            },
          ],
        },
      };

      setIngesting(false);
      onCandidateAdded(newCandidate);
      onClose();
      }, 1350),
    ];
  };

  return (
    <div
      onClick={() => {
        if (!ingesting) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2329]/30 p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="导入候选人简历与解析入库"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-lg border border-[#E5E6EB] bg-white"
      >
        <div className="flex items-center justify-between gap-3 border-b border-[#E5E6EB] px-5 py-3.5">
          <div className="flex min-w-0 items-center gap-2">
            <FileUp className="h-4 w-4 shrink-0 text-[var(--accent)]" />
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-[#1F2329]">
                导入候选人简历与解析入库
              </h3>
              <p className="text-[11px] text-[#646A73]">
                支持上传 PDF / TXT / MD 简历文件，自动完成去重归档、结构化切块与向量索引
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={ingesting}
            aria-label="关闭导入窗口"
            className="shrink-0 rounded p-1 text-[#8F959E] transition-colors hover:bg-[#F5F6F8] hover:text-[#4E5358] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5 text-xs">
          {/* File Dropzone + Quick Preset */}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-[var(--accent-line)] bg-[var(--accent-tint)] px-3.5 py-2 font-medium text-[var(--accent)] hover:bg-[var(--accent-tint)]">
              <Upload className="h-4 w-4" />
              <span>{fileName ? `已选择：${fileName}` : '选择本地简历文件 (.pdf / .txt / .md)'}</span>
              <input
                type="file"
                accept=".pdf,.txt,.md"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>

            <button
              type="button"
              onClick={applySamplePreset}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E6EB] bg-[#F7F8FA] px-3 py-2 font-medium text-[#4E5358] hover:bg-[#F5F6F8]"
            >
              <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
              <span>载入标准简历模板</span>
            </button>
          </div>

          {/* Candidate Metadata */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="resume-cand-name" className="mb-1 block font-semibold text-[#4E5358]">
                候选人姓名
              </label>
              <input
                id="resume-cand-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-md border border-[#E5E6EB] px-2.5 py-1.5 text-xs text-[#1F2329] outline-none focus:border-[var(--accent)]"
              />
            </div>
            <div>
              <label htmlFor="resume-cand-edu" className="mb-1 block font-semibold text-[#4E5358]">
                最高学历
              </label>
              <select
                id="resume-cand-edu"
                value={education}
                onChange={(e) => setEducation(e.target.value as EducationLevel)}
                className="w-full rounded-md border border-[#E5E6EB] bg-white px-2.5 py-1.5 text-xs text-[#1F2329] outline-none focus:border-[var(--accent)]"
              >
                <option value="硕士">硕士</option>
                <option value="本科">本科</option>
                <option value="大专">大专</option>
              </select>
            </div>
            <div>
              <label htmlFor="resume-cand-years" className="mb-1 block font-semibold text-[#4E5358]">
                工作年限（年）
              </label>
              <input
                id="resume-cand-years"
                type="number"
                step={0.5}
                min={0}
                max={20}
                value={years}
                onChange={(e) => setYears(Number(e.target.value))}
                className="w-full rounded-md border border-[#E5E6EB] px-2.5 py-1.5 text-xs text-[#1F2329] outline-none focus:border-[var(--accent)]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="resume-cand-skills" className="mb-1 block font-semibold text-[#4E5358]">
              技能标签（逗号分隔，参与 SQL 白名单过滤）
            </label>
            <input
              id="resume-cand-skills"
              type="text"
              value={skillsText}
              onChange={(e) => setSkillsText(e.target.value)}
              className="w-full rounded-md border border-[#E5E6EB] px-2.5 py-1.5 font-mono text-[11px] text-[#1F2329] outline-none focus:border-[var(--accent)]"
            />
          </div>

          <div>
            <label htmlFor="resume-cand-raw" className="mb-1 block font-semibold text-[#4E5358]">
              简历核心正文（将按段落切分为可溯源 Chunk）
            </label>
            <textarea
              id="resume-cand-raw"
              rows={4}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              className="w-full rounded-md border border-[#E5E6EB] p-2.5 text-xs leading-relaxed text-[#1F2329] outline-none focus:border-[var(--accent)]"
            />
          </div>

          {/* 3-stage pipeline progress */}
          {ingesting && (
            <div
              role="status"
              aria-live="polite"
              className="space-y-2 rounded-lg border border-[var(--accent-line)] bg-[var(--accent-tint)] p-3"
            >
              {INGESTION_STAGES.map((st, idx) => {
                const done = idx < stageIndex;
                const active = idx === stageIndex;
                return (
                  <div key={st.id} className="flex items-start gap-2">
                    {done ? (
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    ) : active ? (
                      <Loader2 className="mt-0.5 h-3.5 w-3.5 shrink-0 animate-spin text-[var(--accent)]" />
                    ) : (
                      <Database className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C9CDD4]" />
                    )}
                    <div>
                      <div
                        className={`font-semibold ${
                          done || active ? 'text-[#1F2329]' : 'text-[#8F959E]'
                        }`}
                      >
                        {st.label}
                      </div>
                      <div className="text-[11px] text-[#646A73]">{st.detail}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-[#E5E6EB] bg-[#F7F8FA] px-5 py-3 sm:flex-row sm:items-center sm:justify-end">
          <button
            type="button"
            disabled={ingesting}
            onClick={onClose}
            className="w-full rounded-lg border border-[#E5E6EB] bg-white px-3.5 py-1.5 text-xs font-medium text-[#4E5358] transition-colors hover:bg-[#F5F6F8] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
          >
            取消
          </button>
          <button
            type="button"
            disabled={ingesting || !name.trim()}
            aria-busy={ingesting}
            onClick={handleStartIngestion}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 py-1.5 text-xs font-semibold text-white transition-all hover:opacity-90 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
          >
            <FileUp className="h-3.5 w-3.5" />
            <span>{ingesting ? '解析入库中...' : '解析并导入人才库'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
