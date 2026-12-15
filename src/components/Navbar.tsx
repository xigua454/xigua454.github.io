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
  const headerRef = useRef<HTMLElement | null>(null);
  const mobileNavRef = useRef<HTMLElement | null>(null);
  const activeMobileTabRef = useRef<HTMLButtonElement | null>(null);

  // Publish real header height so sticky mobile tabs can dock flush underneath
  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;

    const sync = () => {
      document.documentElement.style.setProperty('--nav-h', `${Math.round(el.offsetHeight)}px`);
    };
    sync();

    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', sync);
      return () => window.removeEventListener('resize', sync);
    }

    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const nav = mobileNavRef.current;
    const btn = activeMobileTabRef.current;
    if (!nav || !btn) return;
    const targetLeft = btn.offsetLeft - nav.clientWidth / 2 + btn.clientWidth / 2;
    nav.scrollTo({ left: Math.max(0, targetLeft), behavior: 'smooth' });
  }, [currentRoute]);

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/85 backdrop-blur-md"
      style={{ boxShadow: '0 1px 0 rgba(255,255,255,0.6), 0 8px 24px -20px rgba(15,23,42,0.25)' }}
    >
      <div className="mx-auto flex min-h-14 max-w-[1440px] items-center justify-between gap-3 px-4 sm:h-16 sm:px-6">
        <div className="flex min-w-0 items-center gap-7">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="flex min-h-[40px] min-w-0 items-center gap-2.5 text-left transition-opacity hover:opacity-85"
          >
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white"
              style={{
                backgroundImage: 'linear-gradient(140deg, #3b76f6 0%, #1d4ed8 100%)',
                boxShadow: '0 8px 18px -8px rgba(37,99,235,0.65)',
              }}
            >
              <Cpu className="h-4 w-4" />
            </span>
            <span className="flex min-w-0 flex-col leading-snug">
              <span className="truncate text-[15px] font-semibold tracking-tight text-slate-900">
                xigua454 <span className="font-normal text-slate-300">/</span>{' '}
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
                  aria-current={active ? 'page' : undefined}
                  onClick={() => onNavigate(item.path)}
                  className={`relative flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors ${
                    active
                      ? 'bg-blue-50/90 text-blue-700'
                      : 'text-slate-600 hover:bg-slate-100/70 hover:text-slate-900'
                  }`}
                >
                  <span>{item.label}</span>
                  {active && (
                    <span className="absolute inset-x-3.5 -bottom-px h-0.5 rounded-full bg-blue-600" />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <div className="hidden items-center gap-1.5 rounded-full bg-emerald-50/80 px-2.5 py-1 text-[11px] font-medium text-emerald-700 sm:flex">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            <span>服务运行正常</span>
          </div>

          <a
            href="https://github.com/xigua454"
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-[inset_0_0_0_1px_#e6ebf2] transition-colors hover:bg-slate-50 hover:text-slate-900"
          >
            <Github className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">xigua454</span>
          </a>
        </div>
      </div>

      {/* Mobile horizontal scrollable single-line nav */}
      <nav
        ref={mobileNavRef}
        aria-label="移动端页面导航"
        className="no-scrollbar flex items-center gap-1.5 overflow-x-auto whitespace-nowrap px-4 pb-2 md:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const active = currentRoute === item.path;
          return (
            <button
              key={item.path}
              ref={active ? activeMobileTabRef : undefined}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => onNavigate(item.path)}
              className={`inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors ${
                active
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'bg-slate-100/80 text-slate-600 hover:bg-slate-200/70'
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
