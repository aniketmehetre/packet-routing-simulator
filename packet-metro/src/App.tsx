import { useEffect, useState } from 'react';
import Lenis from 'lenis';
import { onApiCall } from './api';
import { setApiToastHandler } from './api/http';
import { TIMINGS } from './lib/constants';
import { useMetro } from './store/useMetro';
import { ScrollProgressBar } from './components/ui/ScrollProgressBar';
import { Navbar } from './components/ui/Navbar';
import { CustomCursor } from './components/ui/CustomCursor';
import { Marquee } from './components/ui/Marquee';
import { Hero } from './sections/Hero';
import { Race } from './sections/Race';
import { Blueprint } from './sections/Blueprint';
import { Journal } from './sections/Journal';
import { ApiStrip } from './sections/ApiStrip';
import { Footer } from './sections/Footer';
import { Playground } from './pages/Playground';

export function App() {
  const [scrollProgress, setScrollProgress] = useState(0);
  const setReducedMotion = useMetro((s) => s.setReducedMotion);
  const flashEndpoint = useMetro((s) => s.flashEndpoint);
  const toastMessage = useMetro((s) => s.toastMessage);
  const setToastMessage = useMetro((s) => s.setToastMessage);
  const initSeedJournal = useMetro((s) => s.initSeedJournal);
  const replayDemo = useMetro((s) => s.replayDemo);

  const isPlayground =
    typeof window !== 'undefined' &&
    (window.location.pathname === '/playground' ||
      new URLSearchParams(window.location.search).has('playground'));

  // Sync prefers-reduced-motion media query with store
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [setReducedMotion]);

  // Global Lenis smooth scroll + scroll progress bar
  useEffect(() => {
    if (isPlayground) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mq.matches) {
      const onScrollFallback = () => {
        const max = Math.max(1, document.body.scrollHeight - window.innerHeight);
        setScrollProgress(window.scrollY / max);
      };
      window.addEventListener('scroll', onScrollFallback, { passive: true });
      return () => window.removeEventListener('scroll', onScrollFallback);
    }

    const lenis = new Lenis({ lerp: 0.09 });
    lenis.on('scroll', (e: { progress?: number; scroll?: number; limit?: number }) => {
      if (typeof e.progress === 'number') {
        setScrollProgress(e.progress);
      } else if (typeof e.scroll === 'number' && typeof e.limit === 'number' && e.limit > 0) {
        setScrollProgress(e.scroll / e.limit);
      }
    });

    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
    };
  }, [isPlayground]);

  // Wire API event monitor, toast notifier, seed journal, and initial demo playback
  useEffect(() => {
    if (isPlayground) return;
    const unsubApi = onApiCall((ep) => flashEndpoint(ep));
    setApiToastHandler((msg) => {
      setToastMessage(msg);
      window.setTimeout(() => setToastMessage(null), 4000);
    });

    void initSeedJournal();
    const demoTimer = window.setTimeout(() => {
      replayDemo();
    }, TIMINGS.DEMO_AUTOSTART_MS);

    return () => {
      unsubApi();
      setApiToastHandler(null);
      window.clearTimeout(demoTimer);
    };
  }, [isPlayground, flashEndpoint, setToastMessage, initSeedJournal, replayDemo]);

  if (isPlayground) {
    return <Playground />;
  }

  return (
    <div className="min-h-screen bg-[#f3f5f7] text-[#0b1320]">
      <ScrollProgressBar progress={scrollProgress} />
      <CustomCursor />
      <Navbar />

      <main>
        <Hero scrollProgress={scrollProgress} />
        <Marquee />
        <Race />
        <Blueprint />
        <Journal />
        <ApiStrip />
      </main>

      <Footer />

      {/* Visible toast notification for HTTP fallback or retry feedback */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-[110] bg-[#0b1320] text-white text-[14px] font-medium px-4 py-3 rounded-2xl shadow-xl border border-[#ffd100]/40 max-w-sm flex items-center gap-3"
        >
          <span>{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="text-[#ffd100] font-bold text-xs uppercase cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}
    </div>
  );
}

export default App;
