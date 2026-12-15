import React, { useEffect, useRef } from 'react';
import { Cpu, Github } from 'lucide-react';

export type RoutePath = '/' | '/talent-eval' | '/ops-query' | '/kora-chat';

interface NavbarProps {
  currentRoute: RoutePath;
  onNavigate: (route: RoutePath) => void;
}

const NAV_ITEMS: { path: RoutePath; label: string }[] = [
  { path: '/', label: '平台总览' },
  { path: '/talent-eval', label: '智聘人才决策' },
  { path: '/ops-query', label: 'OpsQuery 运维数问' },
  { path: '/kora-chat', label: 'Kora 智能客服' },
];

export const Navbar: React.FC<NavbarProps> = ({ currentRoute, onNavigate }) => {
  const mobileNavRef = useRef<HTMLElement | null>(null);
  const activeMobileTabRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const nav = mobileNavRef.current;
    const btn = activeMobileTabRef.current;
    if (!nav || !btn) return;
    const targetLeft = btn.offsetLeft - nav.clientWidth / 2 + btn.clientWidth / 2;
    nav.scrollTo({ left: Math.max(0, targetLeft), behavior: 'smooth' });
  }, [currentRoute]);

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex min-h-12 max-w-[1440px] items-center justify-between gap-2 px-3 py-1.5 sm:h-14 sm:px-6 sm:py-0">
        <div className="flex min-w-0 items-center gap-6">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="flex min-h-[36px] min-w-0 items-center gap-2 text-left transition-opacity hover:opacity-85"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white shadow-xs">
              <Cpu className="h-4 w-4" />
            </span>
            <span className="flex min-w-0 flex-col leading-snug">
              <span className="truncate text-sm font-semibold tracking-tight text-slate-900">
                xigua454 <span className="font-normal text-slate-400">·</span>{' '}
                <span className="md:hidden">AI Enterprise</span>
                <span className="hidden md:inline">AI Enterprise Suite</span>
              </span>
              <span className="hidden text-[11px] text-slate-500 md:block">
                企业级 AI Agent 业务协同与智能决策平台
              </span>
            </span>
          </button>

          <nav className="hidden items-center gap-1 md:flex" aria-label="主导航">
            {NAV_ITEMS.map((item) => {
              const active = currentRoute === item.path;
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => onNavigate(item.path)}
                  className={`flex min-h-[36px] items-center gap-1.5 rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors ${
                    active
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <div className="hidden items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600 sm:flex">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            <span>服务运行正常</span>
          </div>

          <a
            href="https://github.com/xigua454"
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50"
          >
            <Github className="h-3.5 w-3.5" />
            <span>xigua454</span>
          </a>
        </div>
      </div>

      {/* Mobile horizontal scrollable single-line nav */}
      <nav
        ref={mobileNavRef}
        aria-label="移动端页面导航"
        className="no-scrollbar flex items-center gap-1.5 overflow-x-auto whitespace-nowrap border-t border-slate-100 bg-white px-3 py-1.5 md:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const active = currentRoute === item.path;
          return (
            <button
              key={item.path}
              ref={active ? activeMobileTabRef : undefined}
              type="button"
              onClick={() => onNavigate(item.path)}
              className={`inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
              }`}
            >
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </header>
  );
};
