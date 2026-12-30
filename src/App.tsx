import { useCallback, useEffect, useState } from 'react';
import { LandingPage } from './pages/LandingPage.tsx';
import { VersionsPage } from './pages/VersionsPage.tsx';
import { AudioEditorTool } from './tools/audio-editor/AudioEditorTool.tsx';
import { MotionEditorTool } from './tools/motion-editor/MotionEditorTool.tsx';

type AppRoute = 'home' | 'editor' | 'motion' | 'versions';

function parseHashRoute(): AppRoute {
  const hash = window.location.hash.toLowerCase();
  if (hash === '#/versions' || hash === '#versions' || hash.startsWith('#/versions/')) {
    return 'versions';
  }
  if (hash === '#/motion' || hash === '#motion' || hash.startsWith('#/motion/')) {
    return 'motion';
  }
  if (hash === '#/editor' || hash === '#editor' || hash.startsWith('#/editor/')) {
    return 'editor';
  }
  return 'home';
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(parseHashRoute);

  useEffect(() => {
    const onHashChange = () => setRoute(parseHashRoute());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((next: AppRoute) => {
    const targetHash =
      next === 'versions'
        ? '#/versions'
        : next === 'motion'
        ? '#/motion'
        : next === 'editor'
        ? '#/editor'
        : '#/';
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  if (route === 'editor') {
    return (
      <AudioEditorTool
        onBackHome={() => navigate('home')}
        onOpenMotionEditor={() => navigate('motion')}
      />
    );
  }

  if (route === 'motion') {
    return (
      <MotionEditorTool
        onBackHome={() => navigate('home')}
        onOpenCodeEditor={() => navigate('editor')}
      />
    );
  }

  if (route === 'versions') {
    return (
      <VersionsPage
        onBackHome={() => navigate('home')}
        onLaunchEditor={() => navigate('editor')}
        onLaunchMotion={() => navigate('motion')}
      />
    );
  }

  return (
    <LandingPage
      onLaunchEditor={() => navigate('editor')}
      onLaunchMotion={() => navigate('motion')}
      onOpenVersions={() => navigate('versions')}
    />
  );
}
