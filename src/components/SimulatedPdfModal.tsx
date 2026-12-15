import React from 'react';
import { FileText, ShieldAlert, ShieldCheck, X } from 'lucide-react';
import type { CandidateProfile } from '../data/talentEvalData';
import { useOverlay } from '../hooks/useOverlay';

interface SimulatedPdfModalProps {
  open: boolean;
  candidate: CandidateProfile | null;
  activeChunkId: string | null;
  onSelectChunk: (chunkId: string) => void;
  onClose: () => void;
}

export const SimulatedPdfModal: React.FC<SimulatedPdfModalProps> = ({
  open,
  candidate,
  activeChunkId,
  onSelectChunk,
  onClose,
}) => {
  useOverlay(open && candidate !== null, onClose);

  if (!open || !candidate) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2329]/30 p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${candidate.name} 简历原件预览`}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-lg border border-[#E5E6EB] bg-[#F5F6F8]"
      >
        {/* PDF Viewer Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E6EB] bg-white px-5 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[var(--accent-tint)] text-[var(--accent)]">
              <FileText className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#1F2329]">
                <span>{candidate.name} · 简历原件预览</span>
                <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                  {candidate.resumeDoc.docVersion}
                </span>
              </div>
              <div className="truncate font-mono text-[10px] text-[#646A73]">
                {candidate.resumeDoc.minioKey} · {candidate.resumeDoc.parsedBy}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-md p-1.5 text-[#8F959E] transition-colors hover:bg-[#F5F6F8] hover:text-[#4E5358]"
            aria-label="关闭原件预览"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* A4 Pages Container */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5 sm:p-7">
          {candidate.resumeDoc.pages.map((page) => (
            <div
              key={page.pageNumber}
              className="mx-auto max-w-[680px] rounded-md border border-[#D0D3D6] bg-white p-6 shadow-sm sm:p-8"
            >
              {/* Page 1 Resume Header */}
              {page.pageNumber === 1 ? (
                <div className="border-b-2 border-[#1F2329] pb-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="text-xl font-semibold tracking-tight text-[#1F2329]">
                      {candidate.name}
                    </h2>
                    <span className="font-mono text-xs font-medium text-[var(--accent)]">
                      {candidate.title}
                    </span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#646A73]">
                    <span>城市：{candidate.city}</span>
                    <span>
                      学历：{candidate.education} · {candidate.school}
                    </span>
                    <span>工作年限：{candidate.years} 年</span>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {candidate.skills.map((sk) => (
                      <span
                        key={sk}
                        className="rounded border border-[#E5E6EB] bg-[#F7F8FA] px-2 py-0.5 font-mono text-[10px] text-[#4E5358]"
                      >
                        {sk}
                      </span>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="mb-4 flex items-center justify-between border-b border-[#E5E6EB] pb-2 text-[11px] text-[#8F959E]">
                  <span>{candidate.name} · 个人简历（续）</span>
                  <span className="font-mono">
                    Page {page.pageNumber} / {candidate.resumeDoc.totalPages}
                  </span>
                </div>
              )}

              {/* Resume Body Sections mapped from Chunks */}
              <div className="mt-5 space-y-4">
                {page.chunks.map((chunk) => {
                  const isFocused = activeChunkId === chunk.chunkId;
                  const isConflict = chunk.highlightType === 'conflict';

                  return (
                    <div
                      key={chunk.chunkId}
                      role="button"
                      tabIndex={0}
                      aria-pressed={isFocused}
                      onClick={() => onSelectChunk(chunk.chunkId)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectChunk(chunk.chunkId);
                        }
                      }}
                      className={`cursor-pointer rounded-lg border p-3.5 transition-all ${
                        isFocused
                          ? isConflict
                            ? 'border-rose-500 bg-rose-50/70 ring-2 ring-rose-200'
                            : 'border-[var(--accent)] bg-[var(--accent-tint)] ring-2 ring-[var(--accent-line)]'
                          : isConflict
                            ? 'border-rose-200 bg-rose-50/25 hover:border-rose-300'
                            : 'border-transparent hover:border-[#E5E6EB] hover:bg-[#F7F8FA]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="text-xs font-semibold text-[#1F2329]">{chunk.section}</h4>
                        <span className="font-mono text-[10px] text-[#8F959E]">
                          {chunk.chunkId} · bbox[{chunk.bbox.join(',')}]
                        </span>
                      </div>
                      <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-[#4E5358]">
                        {chunk.text}
                      </p>

                      {isFocused && (
                        <div
                          className={`mt-2 inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-[11px] font-medium ${
                            isConflict
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {isConflict ? (
                            <>
                              <ShieldAlert className="h-3.5 w-3.5" />
                              <span>冲突证据高亮锁定</span>
                            </>
                          ) : (
                            <>
                              <ShieldCheck className="h-3.5 w-3.5" />
                              <span>证据坐标已锁定 · 原文连续匹配</span>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-[#E5E6EB] pt-3 font-mono text-[10px] text-[#8F959E]">
                <span>SHA-256: {candidate.resumeDoc.sha256}</span>
                <span>
                  PAGE {page.pageNumber} / {candidate.resumeDoc.totalPages}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
