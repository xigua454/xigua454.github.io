import React from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Layers,
  Loader2,
  ShieldAlert,
  X,
} from 'lucide-react';
import { useOverlay } from '../hooks/useOverlay';

export interface MobileTabItem<T extends string> {
  id: T;
  label: string;
}

export function MobileTabCapsule<T extends string>({
  tabs,
  activeTab,
  onSelect,
}: {
  tabs: MobileTabItem<T>[];
  activeTab: T;
  onSelect: (tab: T) => void;
}) {
  return (
    <div
      className="sticky z-30 -mx-4 mb-4 px-4 pt-2.5 pb-3 sm:-mx-6 sm:px-6 lg:hidden"
      style={{
        top: 'var(--nav-h, 108px)',
        backgroundImage:
          'linear-gradient(180deg, rgba(246,248,251,0.96) 0%, rgba(246,248,251,0.92) 72%, rgba(246,248,251,0) 100%)',
      }}
    >
      <div
        role="tablist"
        aria-label="移动端视图切换"
        className="grid grid-cols-3 gap-1 rounded-2xl bg-white/90 p-1 shadow-[0_1px_1px_rgba(15,23,42,0.03),0_10px_28px_-16px_rgba(15,23,42,0.22)] ring-1 ring-slate-200/70 backdrop-blur-md"
      >
        {tabs.map((t) => {
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                onSelect(t.id);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`min-h-[42px] truncate rounded-xl px-2 py-1.5 text-[13px] font-semibold transition-all ${
                active
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100/70 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export const ArchDrawerTrigger: React.FC<{
  onClick: () => void;
  label?: string;
}> = ({ onClick, label = '系统架构 / 评测指标' }) => (
  <button
    type="button"
    onClick={onClick}
    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-medium text-slate-600 shadow-[inset_0_0_0_1px_#e6ebf2] transition-colors hover:bg-slate-50 hover:text-slate-900"
  >
    <Layers className="h-3.5 w-3.5 text-slate-500" />
    <span>{label}</span>
  </button>
);

export interface ArchMetricItem {
  value: string;
  label: string;
  note?: string;
}

export interface ArchSectionItem {
  title: string;
  badge?: string;
  items: string[];
}

export const ArchSpecDrawer: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle: string;
  metrics: ArchMetricItem[];
  sections: ArchSectionItem[];
  extraContent?: React.ReactNode;
}> = ({ open, onClose, title, subtitle, metrics, sections, extraContent }) => {
  useOverlay(open, onClose);

  if (!open) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/30 backdrop-blur-[2px]"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-200/70 px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <Layers className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h3 className="truncate text-[15px] font-semibold text-slate-900">{title}</h3>
              <p className="truncate text-[11px] text-slate-500">{subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
            aria-label="关闭抽屉"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 text-xs">
          <div>
            <div className="mb-2.5 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
              核心评测与运行基线
            </div>
            <div className="grid grid-cols-2 gap-3">
              {metrics.map((m) => (
                <div key={m.label} className="surface-panel p-3.5">
                  <div className="font-mono text-lg font-bold tracking-tight text-slate-900 tabular-nums">
                    {m.value}
                  </div>
                  <div className="mt-1 font-semibold text-blue-700">{m.label}</div>
                  {m.note && (
                    <div className="mt-1 text-[11px] leading-snug text-slate-500">{m.note}</div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {sections.map((sec) => (
            <div key={sec.title} className="rounded-2xl bg-white p-4 ring-1 ring-slate-200/80">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-900">{sec.title}</span>
                {sec.badge && (
                  <span className="shrink-0 rounded-full bg-blue-50 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-blue-700">
                    {sec.badge}
                  </span>
                )}
              </div>
              <ul className="mt-2.5 space-y-2 text-slate-600">
                {sec.items.map((it) => (
                  <li key={it} className="leading-relaxed">
                    · {it}
                  </li>
                ))}
              </ul>
            </div>
          ))}

          {extraContent}
        </div>

        <div className="flex items-center justify-end border-t border-slate-200/70 bg-slate-50/70 px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white transition-all hover:bg-slate-800 active:scale-[0.99] sm:w-auto"
          >
            关闭
          </button>
        </div>
      </div>
    </div>
  );
};

export type PipelineRunStatus = 'idle' | 'running' | 'paused' | 'error' | 'done';

export const PipelineStepStrip: React.FC<{
  title: string;
  steps: string[];
  activeIdx: number;
  status: PipelineRunStatus;
  summaryText?: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ title, steps, activeIdx, status, summaryText, actionLabel, onAction }) => {
  const toneCls =
    status === 'error'
      ? 'bg-rose-50/60 ring-rose-200/70'
      : status === 'paused'
        ? 'bg-amber-50/60 ring-amber-200/70'
        : status === 'running'
          ? 'bg-blue-50/60 ring-blue-200/70'
          : 'surface-panel';

  return (
    <div className={`rounded-2xl p-3.5 text-xs ring-1 ring-inset ${toneCls}`}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 font-semibold text-slate-800">
          {status === 'running' ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />
          ) : status === 'paused' ? (
            <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
          ) : status === 'error' ? (
            <ShieldAlert className="h-3.5 w-3.5 text-rose-600" />
          ) : (
            <Activity className="h-3.5 w-3.5 text-emerald-600" />
          )}
          <span>{title}</span>
          {summaryText && <span className="font-normal text-slate-500">· {summaryText}</span>}
        </div>

        {actionLabel && onAction && (
          <button
            type="button"
            onClick={onAction}
            className="inline-flex min-h-[32px] items-center gap-1 rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-blue-700 shadow-[inset_0_0_0_1px_#dbe6f7] transition-colors hover:bg-blue-50"
          >
            <span>{actionLabel}</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-1.5 text-[11px] sm:flex sm:flex-wrap">
        {steps.map((step, idx) => {
          const isCompleted = status === 'done' || idx < activeIdx;
          const isCurrent = status !== 'done' && status !== 'idle' && idx === activeIdx;

          let pillCls = 'bg-white/80 text-slate-400 ring-1 ring-inset ring-slate-200/70';
          if (isCurrent && status === 'error') {
            pillCls = 'bg-rose-600 text-white font-semibold';
          } else if (isCurrent && status === 'paused') {
            pillCls = 'bg-amber-500 text-white font-semibold';
          } else if (isCurrent && status === 'running') {
            pillCls = 'bg-blue-600 text-white font-semibold';
          } else if (isCompleted) {
            pillCls = 'bg-emerald-50 text-emerald-800 font-medium ring-1 ring-inset ring-emerald-200/70';
          }

          return (
            <div
              key={step}
              className={`truncate rounded-lg px-2.5 py-1.5 text-center transition-colors sm:flex-1 ${pillCls}`}
              title={step}
            >
              {step}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const FeedbackModal: React.FC<{
  open: boolean;
  tone: 'success' | 'warning' | 'error';
  title: string;
  description: string;
  children?: React.ReactNode;
  primaryLabel?: string;
  onPrimary?: () => void;
  secondaryLabel?: string;
  onClose: () => void;
}> = ({
  open,
  tone,
  title,
  description,
  children,
  primaryLabel = '知道了',
  onPrimary,
  secondaryLabel,
  onClose,
}) => {
  useOverlay(open, onClose);

  if (!open) return null;

  const headerTone =
    tone === 'error'
      ? 'bg-rose-50/70 text-rose-700'
      : tone === 'warning'
        ? 'bg-amber-50/70 text-amber-700'
        : 'bg-emerald-50/70 text-emerald-700';

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 p-4 backdrop-blur-[2px]"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl"
      >
        <div className={`flex items-center justify-between gap-3 px-5 py-4 ${headerTone}`}>
          <div className="flex min-w-0 items-center gap-2">
            {tone === 'error' ? (
              <ShieldAlert className="h-4 w-4 shrink-0 text-rose-600" />
            ) : tone === 'warning' ? (
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            )}
            <h3 className="text-[15px] font-semibold text-slate-900">{title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭提示"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-white/70 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5 text-xs">
          <p className="leading-relaxed text-slate-600">{description}</p>
          {children}
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-slate-200/70 bg-slate-50/70 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-end">
          {secondaryLabel && (
            <button
              type="button"
              onClick={onClose}
              className="btn-secondary w-full text-xs sm:w-auto"
            >
              {secondaryLabel}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (onPrimary) {
                onPrimary();
              } else {
                onClose();
              }
            }}
            className="btn-primary w-full text-xs sm:w-auto"
          >
            {primaryLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
