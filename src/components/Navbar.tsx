import React, { useEffect, useRef } from 'react';
import {
  Github,
  Headset,
  LayoutGrid,
  ServerCog,
  UserCheck,
  type LucideIcon,
} from 'lucide-react';

export type RoutePath = '/' | '/talent-eval' | '/ops-query' | '/kora-chat';

/** Per-route restrained accent + canvas. 90% white/grey, 10% single low-saturation hue. */
export const ROUTE_THEME: Record<RoutePath, { accent: string; canvas: string }> = {
  '/': { accent: '#1F2329', canvas: '#F5F6F8' },
  '/talent-eval': { accent: '#1664FF', canvas: '#F7F7F5' },
  '/ops-query': { accent: '#0F6B82', canvas: '#F2F4F7' },
  '/kora-chat': { accent: '#0F766E', canvas: '#F6F8F7' },
};

interface NavbarProps {
  currentRoute: RoutePath;
  onNavigate: (route: RoutePath) => void;
}

const NAV_ITEMS: { path: RoutePath; label: string; icon: LucideIcon }[] = [
  { path: '/', label: '作品集总览', icon: LayoutGrid },
  { path: '/talent-eval', label: '智聘人才决策', icon: UserCheck },
  { path: '/ops-query', label: 'OpsQuery 运维数问', icon: ServerCog },
  { path: '/kora-chat', label: 'Kora 智能客服', icon: Headset },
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
      className="sticky top-0 z-40 border-b border-[#E5E6EB] bg-white"
    >
      <div className="mx-auto flex h-11 max-w-[1160px] items-center justify-between gap-3 px-4 sm:px-6">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="flex min-w-0 items-center gap-2 text-left transition-opacity hover:opacity-80"
        >
          <span className="icon-badge icon-badge-sm">
            <LayoutGrid className="h-3.5 w-3.5" />
          </span>
          <span className="truncate text-[13px] font-semibold tracking-tight text-[#1F2329]">
            xigua454
          </span>
          <span className="hidden text-[12px] text-[#8F959E] lg:inline">
            AI Agent 工程实践作品集
          </span>
        </button>

        <nav className="hidden items-center gap-0.5 md:flex" aria-label="主导航">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = currentRoute === item.path;
            return (
              <button
                key={item.path}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => onNavigate(item.path)}
                className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-[13px] font-medium transition-colors ${
                  active
                    ? 'bg-[var(--accent-tint)] text-[var(--accent)]'
                    : 'text-[#646A73] hover:bg-[#F5F6F8] hover:text-[#1F2329]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-1">
          {/* Mobile: icon-only single row keeps the top bar at 44px */}
          <nav
            ref={mobileNavRef}
            aria-label="移动端页面导航"
            className="no-scrollbar flex items-center gap-0.5 overflow-x-auto md:hidden"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = currentRoute === item.path;
              return (
                <button
                  key={item.path}
                  ref={active ? activeMobileTabRef : undefined}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  aria-label={item.label}
                  title={item.label}
                  onClick={() => onNavigate(item.path)}
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md transition-colors ${
                    active
                      ? 'bg-[var(--accent-tint)] text-[var(--accent)]'
                      : 'text-[#646A73] hover:bg-[#F5F6F8]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                </button>
              );
            })}
          </nav>

          <a
            href="https://github.com/xigua454"
            target="_blank"
            rel="noreferrer"
            aria-label="GitHub 主页"
            title="GitHub @xigua454"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#646A73] transition-colors hover:bg-[#F5F6F8] hover:text-[#1F2329]"
          >
            <Github className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    </header>
  );
};
