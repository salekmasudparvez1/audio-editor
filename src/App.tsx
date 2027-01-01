import { useCallback, useEffect, useState } from 'react';
import { LandingPage } from './pages/LandingPage.tsx';
import { VersionsPage } from './pages/VersionsPage.tsx';
import { AudioEditorTool } from './tools/audio-editor/AudioEditorTool.tsx';
import { MotionEditorTool } from './tools/motion-editor/MotionEditorTool.tsx';
import { PdfConverterTool } from './tools/pdf-converter/PdfConverterTool.tsx';
import { VectorEditorTool } from './tools/vector-editor/VectorEditorTool.tsx';

type AppRoute = 'home' | 'editor' | 'motion' | 'vector' | 'pdf' | 'versions';

function parseHashRoute(): AppRoute {
  const hash = window.location.hash.toLowerCase();
  if (hash === '#/versions' || hash === '#versions' || hash.startsWith('#/versions/')) {
    return 'versions';
  }
  if (
    hash === '#/pdf' ||
    hash === '#pdf' ||
    hash.startsWith('#/pdf/') ||
    hash === '#/tools/pdf-to-image' ||
    hash.startsWith('#/tools/pdf-to-image/')
  ) {
    return 'pdf';
  }
  if (
    hash === '#/vector' ||
    hash === '#vector' ||
    hash.startsWith('#/vector/') ||
    hash === '#/tools/vector-motion' ||
    hash.startsWith('#/tools/vector-motion/')
  ) {
    return 'vector';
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
        : next === 'pdf'
        ? '#/pdf'
        : next === 'vector'
        ? '#/vector'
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
        onOpenVectorEditor={() => navigate('vector')}
        onOpenPdfConverter={() => navigate('pdf')}
      />
    );
  }

  if (route === 'motion') {
    return (
      <MotionEditorTool
        onBackHome={() => navigate('home')}
        onOpenCodeEditor={() => navigate('editor')}
        onOpenVectorEditor={() => navigate('vector')}
        onOpenPdfConverter={() => navigate('pdf')}
      />
    );
  }

  if (route === 'vector') {
    return (
      <VectorEditorTool
        onBackHome={() => navigate('home')}
        onOpenCodeEditor={() => navigate('editor')}
        onOpenMotionEditor={() => navigate('motion')}
        onOpenPdfConverter={() => navigate('pdf')}
      />
    );
  }

  if (route === 'pdf') {
    return (
      <PdfConverterTool
        onBackHome={() => navigate('home')}
        onOpenCodeEditor={() => navigate('editor')}
        onOpenMotionEditor={() => navigate('motion')}
        onOpenVectorEditor={() => navigate('vector')}
      />
    );
  }

  if (route === 'versions') {
    return (
      <VersionsPage
        onBackHome={() => navigate('home')}
        onLaunchEditor={() => navigate('editor')}
        onLaunchMotion={() => navigate('motion')}
        onLaunchVector={() => navigate('vector')}
        onLaunchPdf={() => navigate('pdf')}
      />
    );
  }

  return (
    <LandingPage
      onLaunchEditor={() => navigate('editor')}
      onLaunchMotion={() => navigate('motion')}
      onLaunchVector={() => navigate('vector')}
      onLaunchPdf={() => navigate('pdf')}
      onOpenVersions={() => navigate('versions')}
    />
  );
}
