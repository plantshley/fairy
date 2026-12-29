import { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { Routes, Route, useLocation, useNavigate } from 'react-router-dom';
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
import { themes, applyTheme } from './themes';
import { trackPageView, trackTiming } from './utils/analytics';
import { useAccessibilitySettings } from './hooks/useAccessibilitySettings';
import { EASE_SOFT } from './utils/pageTransition';

// Landing pages load eagerly; the rest are split into their own chunks so a
// home-page visit doesn't download Konva or the color picker.
// Pages are named exports, so each import is mapped onto `default` for lazy().
const Shop = lazy(() => import('./pages/Shop').then((m) => ({ default: m.Shop })));
const Links = lazy(() => import('./pages/Links').then((m) => ({ default: m.Links })));
const Customs = lazy(() => import('./pages/Customs').then((m) => ({ default: m.Customs })));
const Gallery = lazy(() => import('./pages/Gallery').then((m) => ({ default: m.Gallery })));
const BuildYourOwnV2 = lazy(() => import('./pages/BuildYourOwnV2').then((m) => ({ default: m.BuildYourOwnV2 })));
const PixelShop = lazy(() => import('./pages/pixel/PixelShop').then((m) => ({ default: m.PixelShop })));
const PixelLinks = lazy(() => import('./pages/pixel/PixelLinks').then((m) => ({ default: m.PixelLinks })));
const PixelCustoms = lazy(() => import('./pages/pixel/PixelCustoms').then((m) => ({ default: m.PixelCustoms })));
const PixelGallery = lazy(() => import('./pages/pixel/PixelGallery').then((m) => ({ default: m.PixelGallery })));

function App() {
  const location = useLocation();
  const navigate = useNavigate();

  // Derive activeTab from current URL path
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

  // Navigation function that updates the URL
  const setActiveTab = (tab) => {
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

  const [currentTheme, setCurrentTheme] = useState(() => {
    const savedId = localStorage.getItem('fairy-theme');
    return (savedId && themes[savedId]) || themes.twinkleFairyDream;
  });
  const a11y = useAccessibilitySettings();
  const [a11yMenuOpen, setA11yMenuOpen] = useState(false);
  const sessionStartRef = useRef(null);
  const pageStartRef = useRef(null);
  const previousTabRef = useRef(null);

  useEffect(() => {
    applyTheme(currentTheme);
    localStorage.setItem('fairy-theme', currentTheme.id);
  }, [currentTheme]);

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


  // Alternate-skin themes render their own in-page nav + background, so the
  // standard left rail and AnimatedBackground are suppressed. CursorSparkles is
  // kept on pixel pages. See src/themes.js (layout flag) and src/styles/pixel.css.
  const pixel = currentTheme.layout === 'pixel';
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
            blank the page that is animating out. */}
        <AnimatePresence mode="wait">
          <Suspense key={location.pathname} fallback={null}>
          <Routes location={location}>
            <Route path="/" element={pixel ? <PixelHome {...pixelPageProps} onThemeChange={setCurrentTheme} /> : <Home currentTheme={currentTheme} />} />
            <Route path="/shop" element={pixel ? <PixelShop {...pixelPageProps} /> : <Shop currentTheme={currentTheme} />} />
            <Route path="/links" element={pixel ? <PixelLinks {...pixelPageProps} /> : <Links currentTheme={currentTheme} />} />
            <Route path="/customs" element={pixel ? <PixelCustoms {...pixelPageProps} /> : <Customs currentTheme={currentTheme} onTabChange={setActiveTab} />} />
            <Route path="/gallery" element={pixel ? <PixelGallery {...pixelPageProps} /> : <Gallery currentTheme={currentTheme} />} />
            <Route path="/build" element={<BuildYourOwnV2 currentTheme={currentTheme} activeTab={activeTab} onTabChange={setActiveTab} onOpenAccessibility={openAccessibility} />} />
          </Routes>
          </Suspense>
        </AnimatePresence>
      </main>

      <ThemeSelector
        currentTheme={currentTheme}
        onThemeChange={setCurrentTheme}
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
