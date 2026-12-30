import { useCallback, useEffect, useState } from 'react';
import { LandingPage } from './pages/LandingPage.tsx';
import { AudioEditorTool } from './tools/audio-editor/AudioEditorTool.tsx';

type AppRoute = 'home' | 'editor';

function parseHashRoute(): AppRoute {
  const hash = window.location.hash.toLowerCase();
  if (hash === '#/editor' || hash === '#editor' || hash.startsWith('#/editor/')) {
    return 'editor';
  }
  return 'home';
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(parseHashRoute);

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseHashRoute());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((next: AppRoute) => {
    const targetHash = next === 'editor' ? '#/editor' : '#/';
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  if (route === 'editor') {
    return <AudioEditorTool onBackHome={() => navigate('home')} />;
  }

  return <LandingPage onLaunchEditor={() => navigate('editor')} />;
}
