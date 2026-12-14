import React from 'react';
import { Cpu, Github, Sparkles } from 'lucide-react';

export type RoutePath = '/' | '/talent-eval' | '/ops-query' | '/kora-chat';

interface NavbarProps {
  currentRoute: RoutePath;
  onNavigate: (route: RoutePath) => void;
}

const NAV_ITEMS: { path: RoutePath; label: string; tag?: string }[] = [
  { path: '/', label: '作品集首页' },
  { path: '/talent-eval', label: '智聘人才决策', tag: 'Live' },
  { path: '/ops-query', label: 'OpsQuery 运维数问', tag: 'Live' },
  { path: '/kora-chat', label: 'Kora 智能客服', tag: 'Live' },
];

export const Navbar: React.FC<NavbarProps> = ({ currentRoute, onNavigate }) => {
  return (
    <header className="sticky top-0 z-40 h-14 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="flex items-center gap-2.5 text-left transition-opacity hover:opacity-85"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600 text-white shadow-xs">
              <Cpu className="h-4 w-4" />
            </span>
            <span className="flex flex-col leading-tight">
              <span className="text-sm font-semibold tracking-tight text-slate-900">
                xigua454 <span className="font-normal text-slate-400">·</span> Agent Portfolio
              </span>
              <span className="text-[11px] text-slate-500">AI Agent 应用开发 · 在线工程作品集</span>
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
                  className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors ${
                    active
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span>{item.label}</span>
                  {item.tag && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-none ${
                        active
                          ? 'bg-blue-600 text-white'
                          : 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                      }`}
                    >
                      {item.tag}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
          <div
            className="hidden items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50/70 px-2.5 py-1 text-[11px] font-medium text-emerald-700 sm:flex"
            title="纯前端轻量 Mock 状态引擎驱动，零后端与 API 依赖，GitHub Pages 免费托管"
          >
            <Sparkles className="h-3 w-3 text-emerald-600" />
            <span>Mock 引擎运行中 · 零 API 依赖</span>
          </div>

          <a
            href="https://github.com/xigua454"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50"
          >
            <Github className="h-3.5 w-3.5" />
            <span>xigua454</span>
          </a>
        </div>
      </div>

      {/* Mobile quick nav */}
      <div className="flex items-center gap-1 overflow-x-auto border-t border-slate-100 bg-white px-4 py-1.5 md:hidden">
        {NAV_ITEMS.map((item) => {
          const active = currentRoute === item.path;
          return (
            <button
              key={item.path}
              type="button"
              onClick={() => onNavigate(item.path)}
              className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-medium ${
                active ? 'bg-blue-50 text-blue-700' : 'text-slate-600'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>
    </header>
  );
};
