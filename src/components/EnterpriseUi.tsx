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
    <div className="sticky top-[92px] z-30 -mx-4 mb-3 border-b border-slate-200/80 bg-[#F8FAFC]/95 px-4 py-2 backdrop-blur-sm lg:hidden">
      <div className="grid grid-cols-3 gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
        {tabs.map((t) => {
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                onSelect(t.id);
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
  );
}

export const ArchDrawerTrigger: React.FC<{
  onClick: () => void;
  label?: string;
}> = ({ onClick, label = '系统架构 / 评测指标' }) => (
  <button
    type="button"
    onClick={onClick}
    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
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
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-[1px]">
      <div className="flex h-full w-full max-w-lg flex-col border-l border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
              <Layers className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm font-bold text-slate-900">{title}</h3>
              <p className="text-[11px] text-slate-500">{subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="关闭抽屉"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
          <div>
            <div className="mb-2 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
              核心评测与运行基线
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {metrics.map((m) => (
                <div
                  key={m.label}
                  className="rounded-lg border border-slate-200 bg-slate-50/80 p-3"
                >
                  <div className="font-mono text-base font-bold text-slate-900 tabular-nums">
                    {m.value}
                  </div>
                  <div className="mt-0.5 font-semibold text-blue-700">{m.label}</div>
                  {m.note && (
                    <div className="mt-1 text-[11px] leading-snug text-slate-500">{m.note}</div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {sections.map((sec) => (
            <div
              key={sec.title}
              className="rounded-xl border border-slate-200 bg-white p-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-900">{sec.title}</span>
                {sec.badge && (
                  <span className="rounded bg-blue-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-blue-700">
                    {sec.badge}
                  </span>
                )}
              </div>
              <ul className="mt-2 space-y-1.5 text-slate-600">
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

        <div className="flex items-center justify-end border-t border-slate-200 bg-slate-50 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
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
  const borderCls =
    status === 'error'
      ? 'border-rose-200 bg-rose-50/40'
      : status === 'paused'
        ? 'border-amber-200 bg-amber-50/50'
        : status === 'running'
          ? 'border-blue-200 bg-blue-50/50'
          : 'border-slate-200 bg-slate-50/70';

  return (
    <div className={`rounded-lg border p-2.5 text-xs ${borderCls}`}>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-semibold text-slate-800">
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
          {summaryText && (
            <span className="font-normal text-slate-500">· {summaryText}</span>
          )}
        </div>

        {actionLabel && onAction && (
          <button
            type="button"
            onClick={onAction}
            className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-blue-700 hover:bg-blue-50"
          >
            <span>{actionLabel}</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-1.5 text-[11px] sm:flex sm:flex-wrap">
        {steps.map((step, idx) => {
          const isCompleted = status === 'done' || idx < activeIdx;
          const isCurrent = status !== 'done' && status !== 'idle' && idx === activeIdx;

          let pillCls = 'border border-slate-200/80 bg-white text-slate-400';
          if (isCurrent && status === 'error') {
            pillCls = 'bg-rose-600 text-white font-semibold';
          } else if (isCurrent && status === 'paused') {
            pillCls = 'bg-amber-500 text-white font-semibold';
          } else if (isCurrent && status === 'running') {
            pillCls = 'bg-blue-600 text-white font-semibold';
          } else if (isCompleted) {
            pillCls = 'border border-emerald-200 bg-emerald-50/90 text-emerald-800 font-medium';
          }

          return (
            <div
              key={step}
              className={`truncate rounded px-2 py-1 text-center transition-colors sm:flex-1 ${pillCls}`}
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
  if (!open) return null;

  const headerTone =
    tone === 'error'
      ? 'bg-rose-50/70 border-rose-200 text-rose-700'
      : tone === 'warning'
        ? 'bg-amber-50/70 border-amber-200 text-amber-700'
        : 'bg-emerald-50/70 border-emerald-200 text-emerald-700';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]">
      <div className="w-full max-w-lg overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
        <div className={`flex items-center justify-between border-b px-5 py-3.5 ${headerTone}`}>
          <div className="flex items-center gap-2">
            {tone === 'error' ? (
              <ShieldAlert className="h-4 w-4 shrink-0 text-rose-600" />
            ) : tone === 'warning' ? (
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            )}
            <h3 className="text-sm font-bold text-slate-900">{title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-white/60 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3.5 p-5 text-xs">
          <p className="leading-relaxed text-slate-600">{description}</p>
          {children}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
          {secondaryLabel && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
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
            className="rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
          >
            {primaryLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
