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
    <div className="min-h-screen overflow-x-hidden bg-[#F8FAFC] text-[#0F172A]">
      <Navbar currentRoute={route} onNavigate={navigate} />

      {route === '/' && <PortfolioHome onNavigate={navigate} />}
      {route === '/talent-eval' && <TalentEvalWorkbench />}
      {route === '/ops-query' && <OpsQueryWorkbench />}
      {route === '/kora-chat' && <KoraChatWorkbench />}

      <footer className="mt-12 border-t border-slate-200 bg-white/70 py-5 text-center text-xs text-slate-500">
        xigua454 · AI Agent 工程作品集 · 纯静态前端 Mock 状态引擎（GitHub Pages 零 API 免费托管）
      </footer>
    </div>
  );
};

export default App;
