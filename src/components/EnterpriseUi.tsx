import React from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Layers,
  Loader2,
  ShieldAlert,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useOverlay } from '../hooks/useOverlay';

export interface MobileTabItem<T extends string> {
  id: T;
  label: string;
  icon?: LucideIcon;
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
      className="sticky z-30 -mx-4 mb-3 bg-[var(--page-canvas)] px-4 pt-2 pb-2 sm:-mx-6 sm:px-6 lg:hidden"
      style={{ top: 'var(--nav-h, 44px)' }}
    >
      <div
        role="tablist"
        aria-label="移动端视图切换"
        className="grid grid-cols-3 gap-1 rounded-lg border border-[#E5E6EB] bg-white p-1"
      >
        {tabs.map((t) => {
          const Icon = t.icon;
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
              className={`flex min-h-[36px] items-center justify-center gap-1.5 truncate rounded-md px-2 py-1 text-[13px] font-medium transition-colors ${
                active
                  ? 'bg-[var(--accent)] text-white'
                  : 'text-[#646A73] hover:bg-[#F5F6F8] hover:text-[#1F2329]'
              }`}
            >
              {Icon && <Icon className="h-3.5 w-3.5 shrink-0" />}
              <span className="truncate">{t.label}</span>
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
    className="inline-flex min-h-[32px] items-center gap-1.5 rounded-md border border-[#E5E6EB] bg-white px-2.5 py-1 text-[12px] font-medium text-[#1F2329] transition-colors hover:bg-[#F5F6F8]"
  >
    <Layers className="h-3.5 w-3.5 text-[var(--accent)]" />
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
      className="fixed inset-0 z-50 flex justify-end bg-[#1F2329]/25"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-lg flex-col border-l border-[#E5E6EB] bg-white"
      >
        <div className="flex items-center justify-between gap-3 border-b border-[#E5E6EB] px-5 py-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="icon-badge icon-badge-sm">
              <Layers className="h-3.5 w-3.5" />
            </span>
            <div className="min-w-0">
              <h3 className="truncate text-[14px] font-semibold text-[#1F2329]">{title}</h3>
              <p className="truncate text-[11px] text-[#646A73]">{subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#8F959E] transition-colors hover:bg-[#F5F6F8] hover:text-[#1F2329]"
            aria-label="关闭抽屉"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4 text-xs">
          <div>
            <div className="mb-2 text-[11px] font-semibold text-[#646A73]">
              核心评测与运行基线
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {metrics.map((m) => (
                <div key={m.label} className="rounded-md border border-[#E5E6EB] p-3">
                  <div className="font-mono text-[17px] font-semibold tracking-tight text-[#1F2329] tabular-nums">
                    {m.value}
                  </div>
                  <div className="mt-1 font-medium text-[var(--accent)]">{m.label}</div>
                  {m.note && (
                    <div className="mt-1 text-[11px] leading-snug text-[#646A73]">{m.note}</div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {sections.map((sec) => (
            <div key={sec.title} className="rounded-md border border-[#E5E6EB] p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[#1F2329]">{sec.title}</span>
                {sec.badge && (
                  <span className="shrink-0 rounded bg-[var(--accent-tint)] px-2 py-0.5 font-mono text-[10px] font-semibold text-[var(--accent)]">
                    {sec.badge}
                  </span>
                )}
              </div>
              <ul className="mt-2.5 space-y-2 text-[#646A73]">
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

        <div className="flex items-center justify-end border-t border-[#E5E6EB] bg-[#F7F8FA] px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-md bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 sm:w-auto"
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
      ? 'border-rose-200 bg-rose-50/40'
      : status === 'paused'
        ? 'border-amber-200 bg-amber-50/40'
        : 'border-[#E5E6EB] bg-[#F7F8FA]';

  return (
    <div className={`rounded-md border px-3 py-2 text-xs ${toneCls}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5 font-medium text-[#1F2329]">
          {status === 'running' ? (
            <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[var(--accent)]" />
          ) : status === 'paused' ? (
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
          ) : status === 'error' ? (
            <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-rose-600" />
          ) : (
            <Activity className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
          )}
          <span className="truncate">{title}</span>
          {summaryText && (
            <span className="truncate font-normal text-[#646A73]">· {summaryText}</span>
          )}
        </div>

        {actionLabel && onAction && (
          <button
            type="button"
            onClick={onAction}
            className="inline-flex min-h-[28px] shrink-0 items-center gap-1 rounded-md border border-[#E5E6EB] bg-white px-2.5 py-0.5 text-[11px] font-medium text-[var(--accent)] transition-colors hover:bg-[var(--accent-tint)]"
          >
            <span>{actionLabel}</span>
          </button>
        )}
      </div>

      <div className="mt-2 flex flex-wrap gap-1 text-[11px]">
        {steps.map((step, idx) => {
          const isCompleted = status === 'done' || idx < activeIdx;
          const isCurrent = status !== 'done' && status !== 'idle' && idx === activeIdx;

          let pillCls = 'bg-white text-[#8F959E] border border-[#E5E6EB]';
          if (isCurrent && status === 'error') {
            pillCls = 'bg-rose-600 text-white font-semibold border border-rose-600';
          } else if (isCurrent && status === 'paused') {
            pillCls = 'bg-amber-500 text-white font-semibold border border-amber-500';
          } else if (isCurrent && status === 'running') {
            pillCls = 'bg-[var(--accent)] text-white font-semibold border border-[var(--accent)]';
          } else if (isCompleted) {
            pillCls = 'bg-white text-[var(--accent)] font-medium border border-[var(--accent-line)]';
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2329]/30 p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg overflow-hidden rounded-lg border border-[#E5E6EB] bg-white"
      >
        <div className={`flex items-center justify-between gap-3 px-5 py-3.5 ${headerTone}`}>
          <div className="flex min-w-0 items-center gap-2">
            {tone === 'error' ? (
              <ShieldAlert className="h-4 w-4 shrink-0 text-rose-600" />
            ) : tone === 'warning' ? (
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            )}
            <h3 className="text-[14px] font-semibold text-[#1F2329]">{title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭提示"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#8F959E] transition-colors hover:bg-white/70 hover:text-[#1F2329]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5 text-xs">
          <p className="leading-relaxed text-[#646A73]">{description}</p>
          {children}
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-[#E5E6EB] bg-[#F7F8FA] px-5 py-3 sm:flex-row sm:items-center sm:justify-end">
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
