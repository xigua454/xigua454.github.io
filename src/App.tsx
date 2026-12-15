import React, { useEffect, useState } from 'react';
import { Navbar, ROUTE_THEME, type RoutePath } from './components/Navbar';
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

  const theme = ROUTE_THEME[route];

  return (
    <div
      className="app-canvas relative isolate min-h-screen text-[#1F2329]"
      style={
        {
          '--accent': theme.accent,
          '--page-canvas': theme.canvas,
        } as React.CSSProperties
      }
    >
      <Navbar currentRoute={route} onNavigate={navigate} />

      {route === '/' && <PortfolioHome onNavigate={navigate} />}
      {route === '/talent-eval' && <TalentEvalWorkbench />}
      {route === '/ops-query' && <OpsQueryWorkbench />}
      {route === '/kora-chat' && <KoraChatWorkbench />}

      {route !== '/kora-chat' && (
        <footer className="mt-10 border-t border-[#E5E6EB] bg-white py-5 text-center text-[12px] text-[#8F959E]">
          xigua454 · 企业级 AI Agent 与可信 RAG 业务工作台
        </footer>
      )}
    </div>
  );
};

export default App;
