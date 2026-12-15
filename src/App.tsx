import React, { useEffect, useState } from 'react';
import { Navbar, type RoutePath } from './components/Navbar';
import { PortfolioHome } from './pages/PortfolioHome';
import { TalentEvalWorkbench } from './pages/TalentEvalWorkbench';
import { OpsQueryWorkbench } from './pages/OpsQueryWorkbench';
import { KoraChatWorkbench } from './pages/KoraChatWorkbench';

function parseHashRoute(): RoutePath {
  const raw = window.location.hash.replace(/^#/, '') || '/';
  if (raw === '/talent-eval' || raw === '/ops-query' || raw === '/kora-chat') {
    return raw;
  }
  return '/';
}

export const App: React.FC = () => {
  const [route, setRoute] = useState<RoutePath>(parseHashRoute);

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseHashRoute());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = (next: RoutePath) => {
    window.location.hash = next === '/' ? '#/' : `#${next}`;
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="app-canvas relative isolate min-h-screen text-[#0B1220]">
      <div
        aria-hidden="true"
        className="canvas-glow pointer-events-none fixed inset-x-0 top-0 -z-10 h-[460px]"
      />
      <Navbar currentRoute={route} onNavigate={navigate} />

      {route === '/' && <PortfolioHome onNavigate={navigate} />}
      {route === '/talent-eval' && <TalentEvalWorkbench />}
      {route === '/ops-query' && <OpsQueryWorkbench />}
      {route === '/kora-chat' && <KoraChatWorkbench />}

      <footer className="mt-16 border-t border-slate-200/70 bg-white/60 py-6 text-center text-xs text-slate-500">
        xigua454 · 企业级 AI Agent 与可信 RAG 业务工作台
      </footer>
    </div>
  );
};

export default App;
