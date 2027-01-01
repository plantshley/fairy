import { useState, useEffect, useLayoutEffect, useRef, lazy, Suspense } from 'react';
import { Routes, Route, useNavigate } from 'react-router-dom';
import { AnimatePresence, MotionConfig } from 'framer-motion';
import { AnimatedBackground } from './components/AnimatedBackground';
import { Navigation } from './components/Navigation';
import { MobileNavigationMenu } from './components/MobileNavigationMenu';
import { ThemeSelector } from './components/ThemeSelector';
import { AccessibilityMenu } from './components/AccessibilityMenu';
import { CursorSparkles } from './components/CursorSparkles';
import { ThemeCursor } from './components/ThemeCursor';
import BackgroundMusic from './components/BackgroundMusic';
import { Home } from './pages/Home';
import { PixelHome } from './pages/pixel/PixelHome';
import { themes, applyTheme, DEFAULT_THEME } from './themes';
import { trackPageView, trackTiming } from './utils/analytics';
import { useAccessibilitySettings } from './hooks/useAccessibilitySettings';
import { usePageCover } from './hooks/usePageCover';
import { EASE_SOFT } from './utils/pageTransition';

// Landing pages load eagerly; the rest are split into their own chunks so a
// home-page visit doesn't download Konva or the color picker.
// Pages are named exports, so each import is mapped onto `default` for lazy().
const Shop = lazy(() => import('./pages/Shop').then((m) => ({ default: m.Shop })));
const Links = lazy(() => import('./pages/Links').then((m) => ({ default: m.Links })));
const Customs = lazy(() => import('./pages/Customs').then((m) => ({ default: m.Customs })));
const Gallery = lazy(() => import('./pages/Gallery').then((m) => ({ default: m.Gallery })));

// These can load ahead of time, behind the pixel theme's transitions. One that has
// already loaded renders right away: React holds a page back for a moment if it has
// to wait for a promise, so lazy() gets a `then` that answers on the spot.
const preloadable = (load, name) => {
  let module;
  const preload = async () => { module ??= await load(); };
  const Page = lazy(() => {
    if (module) return { then: (done) => done({ default: module[name] }) };
    return load().then((m) => ({ default: m[name] }));
  });
  return [Page, preload];
};
const [BuildYourOwnV2, loadBuild] = preloadable(() => import('./pages/BuildYourOwnV2'), 'BuildYourOwnV2');
const [PixelShop, loadShop] = preloadable(() => import('./pages/pixel/PixelShop'), 'PixelShop');
const [PixelLinks, loadLinks] = preloadable(() => import('./pages/pixel/PixelLinks'), 'PixelLinks');
const [PixelCustoms, loadCustoms] = preloadable(() => import('./pages/pixel/PixelCustoms'), 'PixelCustoms');
const [PixelGallery, loadGallery] = preloadable(() => import('./pages/pixel/PixelGallery'), 'PixelGallery');
const pixelPreloads = { '/build': loadBuild, '/shop': loadShop, '/links': loadLinks, '/customs': loadCustoms, '/gallery': loadGallery };
const loadPixelPage = async (path) => { await pixelPreloads[path]?.(); };

// Reports that the page beside it is on the screen, not just loading.
const PageReady = ({ onReady }) => {
  useEffect(() => { onReady(); }, [onReady]);
  return null;
};

function App() {
  const navigate = useNavigate();
  const [currentTheme, setCurrentTheme] = useState(() => {
    let savedId = null;
    try {
      savedId = localStorage.getItem('fairy-theme');
    } catch {
      // Storage is blocked.
    }
    return themes[savedId] || themes[DEFAULT_THEME];
  });
  const a11y = useAccessibilitySettings();
  // Alternate-skin themes render their own in-page nav + background, so the
  // standard left rail and AnimatedBackground are suppressed. CursorSparkles is
  // kept on pixel pages. See src/themes.js (layout flag) and src/styles/pixel.css.
  const pixel = currentTheme.layout === 'pixel';
  const { shown: location, changes, onPageReady, replay, coverChange } = usePageCover({
    enabled: pixel && !a11y.reduceMotion,
    loadPage: loadPixelPage,
  });

  // Derive activeTab from the page on the screen
  const pathToTab = {
    '/': 'home',
    '/shop': 'shop',
    '/links': 'links',
    '/gallery': 'gallery',
    '/build': 'build',
    '/customs': 'customs',
  };
  const activeTab = pathToTab[location.pathname] || 'home';
  // The customs form has no tab of its own; it opens from Links.
  const navTab = activeTab === 'customs' ? 'links' : activeTab;

  // Navigation function that updates the URL. In the pixel theme, going home plays
  // its transition even from the home page.
  const setActiveTab = (tab) => {
    if (tab === 'home' && activeTab === 'home') replay();
    const tabToPath = {
      'home': '/',
      'shop': '/shop',
      'links': '/links',
      'gallery': '/gallery',
      'build': '/build',
      'customs': '/customs',
    };
    navigate(tabToPath[tab] || '/');
  };

  const [a11yMenuOpen, setA11yMenuOpen] = useState(false);
  const sessionStartRef = useRef(null);
  const pageStartRef = useRef(null);
  const previousTabRef = useRef(null);

  // Before the first paint, so the page doesn't flash in another theme's colors.
  useLayoutEffect(() => { applyTheme(currentTheme); }, [currentTheme]);

  // Only a theme that someone picked is stored, so everyone else gets DEFAULT_THEME
  // even if it changes later.
  const pickedThemeRef = useRef(null);
  const chooseTheme = (theme) => {
    pickedThemeRef.current = theme; // They may pick another one during the transition.
    const change = () => setCurrentTheme(pickedThemeRef.current);
    // The other pages are different components in the pixel theme. The Build page is the
    // same one, so it keeps what's selected and open.
    if (theme.layout === 'pixel' && !pixel && !a11y.reduceMotion) coverChange(change, { restart: activeTab !== 'build' });
    else change();
    try {
      localStorage.setItem('fairy-theme', theme.id);
    } catch {
      // Storage is blocked, so the choice lasts until they leave.
    }
  };

  // Track session start time on mount
  useEffect(() => {
    sessionStartRef.current = Date.now();
    pageStartRef.current = Date.now();

    // Track total session duration on unmount/page close
    const handleBeforeUnload = () => {
      if (sessionStartRef.current) {
        const sessionDuration = Math.round((Date.now() - sessionStartRef.current) / 1000);
        trackTiming('session_duration', sessionDuration, 'engagement');
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      handleBeforeUnload(); // Also track on component unmount
    };
  }, []);

  // Track page changes with time on page
  useEffect(() => {
    // Track time on previous page
    if (previousTabRef.current && pageStartRef.current) {
      const timeOnPage = Math.round((Date.now() - pageStartRef.current) / 1000);
      trackTiming(`${previousTabRef.current}_page_time`, timeOnPage, 'page_engagement');
    }

    // Track new page view
    trackPageView(activeTab);

    // Reset page timer
    pageStartRef.current = Date.now();
    previousTabRef.current = activeTab;
  }, [activeTab]);

  const openAccessibility = () => setA11yMenuOpen(true);
  const pixelPageProps = {
    currentTheme,
    activeTab: navTab,
    onTabChange: setActiveTab,
    onOpenAccessibility: openAccessibility,
  };

  return (
    // The default transition replaces framer-motion's bouncy spring.
    <MotionConfig reducedMotion={a11y.reduceMotion ? 'always' : 'never'} transition={{ duration: 0.4, ease: EASE_SOFT }}>
    <div className="min-h-dvh overflow-hidden">
      {!pixel && <AnimatedBackground themeEmojis={currentTheme.emojis} />}
      {activeTab !== 'build' && !a11y.reduceMotion && <CursorSparkles currentTheme={currentTheme} />}

      {/* Animated theme cursor. Suppressed on the build page (Konva sets its own
          resize/move cursors), under reduced motion, and under high contrast —
          in each of those cases index.css falls back to the static url() cursor
          or the system one. */}
      {activeTab !== 'build' && !a11y.reduceMotion && !a11y.highContrast && (
        <ThemeCursor currentTheme={currentTheme} />
      )}

      {!pixel && <Navigation activeTab={navTab} onTabChange={setActiveTab} currentTheme={currentTheme} />}

      <main className={`min-h-dvh ${pixel ? 'w-full' : `${activeTab === 'build' ? '' : 'lg:ml-20'} flex items-center justify-center`}`}>
        {/* The key sits on Suspense (AnimatePresence's direct child) so the exit
            animation still runs; Suspense is inside so a loading page doesn't
            blank the page that is animating out. A page that changes behind a
            pixel transition starts over with a new key instead, so it swaps with
            no fade of its own. */}
        <AnimatePresence key={changes} mode="wait" initial={changes === 0}>
          <Suspense key={location.pathname} fallback={null}>
          <Routes location={location}>
            <Route path="/" element={pixel ? <PixelHome {...pixelPageProps} onThemeChange={chooseTheme} /> : <Home currentTheme={currentTheme} />} />
            <Route path="/shop" element={pixel ? <PixelShop {...pixelPageProps} /> : <Shop currentTheme={currentTheme} />} />
            <Route path="/links" element={pixel ? <PixelLinks {...pixelPageProps} /> : <Links currentTheme={currentTheme} />} />
            <Route path="/customs" element={pixel ? <PixelCustoms {...pixelPageProps} /> : <Customs currentTheme={currentTheme} onTabChange={setActiveTab} />} />
            <Route path="/gallery" element={pixel ? <PixelGallery {...pixelPageProps} /> : <Gallery currentTheme={currentTheme} />} />
            <Route path="/build" element={<BuildYourOwnV2 currentTheme={currentTheme} activeTab={activeTab} onTabChange={setActiveTab} onOpenAccessibility={openAccessibility} />} />
          </Routes>
          <PageReady onReady={onPageReady} />
          </Suspense>
        </AnimatePresence>
      </main>

      <ThemeSelector
        currentTheme={currentTheme}
        onThemeChange={chooseTheme}
        activeTab={activeTab}
      />

      {/* Mobile navigation menu - only show on build. Under the pixel theme the
          desktop build page uses the in-page pixel NavBar instead, so the
          hamburger is hidden on large screens there. */}
      {activeTab === 'build' && (
        <div className={pixel ? 'lg:hidden' : undefined}>
          <MobileNavigationMenu
            activeTab={activeTab}
            onTabChange={setActiveTab}
            currentTheme={currentTheme}
            onOpenAccessibility={() => setA11yMenuOpen(true)}
          />
        </div>
      )}

      {/* Background music control. Hidden under the pixel theme, where the
          in-page "now playing" widget on PixelHome controls the same audio, and
          on the build page, where it lives in MobileNavigationMenu. */}
      {!pixel && activeTab !== 'build' && <BackgroundMusic />}

      <AccessibilityMenu
        currentTheme={currentTheme}
        activeTab={activeTab}
        isOpen={a11yMenuOpen}
        onOpenChange={setA11yMenuOpen}
        fontScale={a11y.fontScale}
        readableFonts={a11y.readableFonts}
        highContrast={a11y.highContrast}
        reduceMotion={a11y.reduceMotion}
        setFontScale={a11y.setFontScale}
        toggleReadableFonts={a11y.toggleReadableFonts}
        toggleHighContrast={a11y.toggleHighContrast}
        toggleReduceMotion={a11y.toggleReduceMotion}
        reset={a11y.reset}
      />
    </div>
    </MotionConfig>
  );
}

export default App;
