import {
  Component,
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { LandingPage } from './pages/LandingPage.tsx';

const VersionsPage = lazy(() =>
  import('./pages/VersionsPage.tsx').then((m) => ({ default: m.VersionsPage }))
);
const AudioEditorTool = lazy(() =>
  import('./tools/audio-editor/AudioEditorTool.tsx').then((m) => ({
    default: m.AudioEditorTool,
  }))
);
const MotionEditorTool = lazy(() =>
  import('./tools/motion-editor/MotionEditorTool.tsx').then((m) => ({
    default: m.MotionEditorTool,
  }))
);
const PdfConverterTool = lazy(() =>
  import('./tools/pdf-converter/PdfConverterTool.tsx').then((m) => ({
    default: m.PdfConverterTool,
  }))
);
const VectorEditorTool = lazy(() =>
  import('./tools/vector-editor/VectorEditorTool.tsx').then((m) => ({
    default: m.VectorEditorTool,
  }))
);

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

const ROUTE_LABELS: Record<Exclude<AppRoute, 'home'>, string> = {
  editor: 'Code & Audio Editor',
  motion: 'Motion Graphics UI',
  vector: 'Vector Motion Editor',
  pdf: 'PDF to Image Studio',
  versions: 'Version History',
};

function RouteFallback({ label }: { label: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="min-h-[100dvh] w-full bg-[#0E0F12] text-[#ECEEF2] flex flex-col items-center justify-center px-6"
    >
      <div className="flex flex-col items-center gap-4 text-center">
        <div
          aria-hidden="true"
          className="w-9 h-9 rounded-full border-2 border-[#252934] border-t-orange-500 animate-spin"
        />
        <div className="space-y-1">
          <p className="text-sm font-semibold text-white">Loading {label}…</p>
          <p className="text-xs text-[#8D95A5]">Preparing browser workspace</p>
        </div>
      </div>
    </div>
  );
}

interface RouteErrorBoundaryProps {
  resetKey: string;
  onGoHome: () => void;
  children: ReactNode;
}

interface RouteErrorBoundaryState {
  hasError: boolean;
}

class RouteErrorBoundary extends Component<
  RouteErrorBoundaryProps,
  RouteErrorBoundaryState
> {
  state: RouteErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): RouteErrorBoundaryState {
    return { hasError: true };
  }

  componentDidUpdate(prevProps: RouteErrorBoundaryProps) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false });
    }
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-[100dvh] w-full bg-[#0E0F12] text-[#ECEEF2] flex items-center justify-center px-6">
        <div className="max-w-sm w-full rounded-xl bg-[#15171C] border border-[#252934] p-6 text-center space-y-4">
          <div className="space-y-1.5">
            <h1 className="text-base font-bold text-white">Could not load this tool</h1>
            <p className="text-xs text-[#9CA3B0] leading-relaxed">
              Your connection may have dropped or the app was updated. Try reloading or return home.
            </p>
          </div>
          <div className="flex items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 h-9 rounded-lg bg-gradient-to-r from-red-500 to-orange-500 hover:from-red-400 hover:to-orange-400 text-white text-xs font-semibold cursor-pointer transition-colors"
            >
              Reload
            </button>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false });
                this.props.onGoHome();
              }}
              className="px-4 h-9 rounded-lg bg-[#1F222B] hover:bg-[#282C37] border border-[#2E323E] text-xs font-medium text-[#D8DCE4] cursor-pointer transition-colors"
            >
              Back Home
            </button>
          </div>
        </div>
      </div>
    );
  }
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

  if (route === 'home') {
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

  let view: ReactNode;
  if (route === 'editor') {
    view = (
      <AudioEditorTool
        onBackHome={() => navigate('home')}
        onOpenMotionEditor={() => navigate('motion')}
        onOpenVectorEditor={() => navigate('vector')}
        onOpenPdfConverter={() => navigate('pdf')}
      />
    );
  } else if (route === 'motion') {
    view = (
      <MotionEditorTool
        onBackHome={() => navigate('home')}
        onOpenCodeEditor={() => navigate('editor')}
        onOpenVectorEditor={() => navigate('vector')}
        onOpenPdfConverter={() => navigate('pdf')}
      />
    );
  } else if (route === 'vector') {
    view = (
      <VectorEditorTool
        onBackHome={() => navigate('home')}
        onOpenCodeEditor={() => navigate('editor')}
        onOpenMotionEditor={() => navigate('motion')}
        onOpenPdfConverter={() => navigate('pdf')}
      />
    );
  } else if (route === 'pdf') {
    view = (
      <PdfConverterTool
        onBackHome={() => navigate('home')}
        onOpenCodeEditor={() => navigate('editor')}
        onOpenMotionEditor={() => navigate('motion')}
        onOpenVectorEditor={() => navigate('vector')}
      />
    );
  } else {
    view = (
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
    <RouteErrorBoundary resetKey={route} onGoHome={() => navigate('home')}>
      <Suspense fallback={<RouteFallback label={ROUTE_LABELS[route]} />}>
        {view}
      </Suspense>
    </RouteErrorBoundary>
  );
}
