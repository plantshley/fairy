import { motion, AnimatePresence } from 'framer-motion';
import { useState, useEffect } from 'react';
import { themes } from '../themes';
import { getAssetPath } from '../utils/assetPath';
import { trackEvent } from '../utils/analytics';
import { HoverSparkles } from './HoverSparkles';
import './pixel/pixelCanvas';

// How long the "choose your theme" bubble stays up once it's on the screen. It
// shows once per page load, the first time someone leaves the pixel home page, and
// when they switch themes with that page's own picker.
const BUBBLE_DURATION_MS = 8000;

// Pet / feed / play button colors from the pixel home.
const PIXEL_COLORS = ['#ff3aa0', '#5ce0f0', '#ffe85c'];

const themeBackground = ({ id, colors }) => {
  if (id === 'glitterGroovyRainbow') {
    return 'linear-gradient(90deg, #ff3399, #ff9933, #ffdd00, #00d4ff, #5599ff, #aa66ff, #ff3399)';
  }
  if (id === 'pixelPegasusOasis') return `linear-gradient(135deg, ${PIXEL_COLORS.join(', ')})`;
  return `linear-gradient(135deg, ${colors.bgGradientStart}, ${colors.bgGradientMid})`;
};

// One theme in the picker. Hovering it plays that theme's own sparkles: stars in
// its colors, or the pixel shimmer.
const ThemeButton = ({ theme, selected, onSelect }) => {
  const [isHovering, setIsHovering] = useState(false);
  const pixel = theme.layout === 'pixel';
  return (
    <div
      className={`relative ${pixel ? 'sm:col-span-2' : ''}`}
      onMouseEnter={() => setIsHovering(true)}
      onMouseLeave={() => setIsHovering(false)}
    >
      {/* The background is its own layer, so the stars pass behind the name. */}
      <div
        className="absolute inset-0 rounded-2xl"
        style={{
          border: selected ? `3px solid ${theme.colors.accentPrimary}` : 'none',
          background: themeBackground(theme),
        }}
      />
      <HoverSparkles currentTheme={theme} isHovering={isHovering} className="-inset-4 z-10" />
      <button
        type="button"
        aria-pressed={selected}
        className="relative z-20 overflow-hidden w-full h-full px-4 py-1.5 rounded-2xl min-h-[4.25rem] sm:min-h-20 flex items-center justify-center"
        onClick={onSelect}
      >
        {pixel && (
          <pixel-canvas
            class="pixel-deco absolute inset-0 pointer-events-none"
            data-colors="#ffffff,#fff3a8,#ffd1ec,#d9fbff"
            data-gap="6"
            data-speed="35"
          />
        )}
        <div className="relative flex flex-col items-center justify-center gap-1 text-center">
          <div className="font-bonbon lowercase tracking-wider text-base sm:text-lg" style={{ color: theme.colors.textPrimary }}>
            {theme.name}
          </div>
          <div className="text-sm sm:text-base">
            {theme.emojis.join(' ')}
          </div>
        </div>
      </button>
    </div>
  );
};

export const ThemeSelector = ({ currentTheme, onThemeChange, activeTab }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [showBubble, setShowBubble] = useState(true);

  const pixel = currentTheme?.layout === 'pixel';

  // On the build page the creature sits top-left at every size, smaller so it
  // clears the control panel. Under the pixel theme the build page's NavBar
  // drops its pegasus to leave this corner free. There's no room for the bubble.
  const onBuild = activeTab === 'build';

  // On the pixel home page the in-page theme picker handles theme switching, so
  // the floating creature + speech bubble are hidden there. It stays on the other
  // pixel pages as the escape hatch back to the standard themes.
  const hideCreature = pixel && activeTab === 'home';

  // The creature is back, so point it out. While it was hidden, only the page's own
  // picker could have changed the theme.
  const [wasHidden, setWasHidden] = useState(hideCreature);
  const [hasLeftPixelHome, setHasLeftPixelHome] = useState(false);
  if (wasHidden !== hideCreature) {
    setWasHidden(hideCreature);
    if (wasHidden && (!pixel || !hasLeftPixelHome)) setShowBubble(true);
    if (wasHidden && pixel) setHasLeftPixelHome(true);
  }

  const bubbleVisible = showBubble && !onBuild && !hideCreature;
  useEffect(() => {
    if (!bubbleVisible) return;
    const id = setTimeout(() => setShowBubble(false), BUBBLE_DURATION_MS);
    return () => clearTimeout(id);
  }, [bubbleVisible]);

  // Preload all creature images on mount
  useEffect(() => {
    const imagesToPreload = [
      getAssetPath('/heart-bright1.webp'),
      getAssetPath('/disco-fever-griffon.webp'),
      getAssetPath('/moon-custom1.webp'),
      getAssetPath('/glacial-seas-dolphin1.webp'),
      getAssetPath('/homura1.webp'),
      getAssetPath('/marcie1.webp'),
      getAssetPath('/rarity1.webp'),
    ];

    imagesToPreload.forEach((src) => {
      const img = new Image();
      img.src = src;
    });
  }, []);

  const getModalCreature = () => {
    switch (currentTheme?.id) {
      case 'twinkleFairyDream':
        return getAssetPath('/heart-bright1.webp');
      case 'glitterGroovyRainbow':
        return getAssetPath('/disco-fever-griffon.webp');
      case 'celestialAngelicClouds':
        return getAssetPath('/moon-custom1.webp');
      case 'crystalSeasideGarden':
        return getAssetPath('/glacial-seas-dolphin1.webp');
      case 'midnightVelvetMeadow':
        return getAssetPath('/homura1.webp');
      case 'sweetCherryLove':
        return getAssetPath('/marcie1.webp');
      case 'pixelPegasusOasis':
        return getAssetPath('/rarity1.webp');
      default:
        return getAssetPath('/heart-bright1.webp');
    }
  };

  return (
    <>
      {/* Corner creature button with speech bubble */}
      {!hideCreature && (
      <div className={`fixed z-50 ${
        onBuild
          ? 'top-2 left-2'
          : 'bottom-20 right-2 landscape:bottom-2 landscape:right-2 lg:bottom-8 lg:right-8'
      }`}>
        {/* Speech bubble - every tab except build, fades out after BUBBLE_DURATION_MS
            or as soon as the theme picker is opened */}
        <AnimatePresence>
        {bubbleVisible && (
          <motion.div
            key="theme-bubble"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
            className="absolute -left-4 top-2 landscape:-left-4 landscape:top-4 sm:-left-6 sm:top-4 lg:-left-4 lg:top-8 w-10 h-10 sm:w-12 sm:h-12 lg:w-16 lg:h-16 rounded-full backdrop-blur-sm text-[7px] sm:text-[8px] lg:text-xs text-center flex flex-col items-center relative overflow-visible"
            style={{
              background: currentTheme?.id === 'midnightVelvetMeadow' ? 'rgba(42, 16, 53, 0.9)' : 'rgba(255, 255, 255, 0.9)',
              color: 'var(--text-primary)',
              lineHeight: '1.1',
              paddingTop: '2px',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
              <div>choose</div>
              <div>your</div>
              <div>theme</div>
              <div>♡⋆｡°✩</div>
            </div>
            {/* Speech bubble tail - triangular, points right toward the creature */}
            <div
              className="absolute bottom-2.5 right-0 rotate-45"
              style={{
                width: 0,
                height: 0,
                borderLeft: '4px solid transparent',
                borderRight: '4px solid transparent',
                borderTop: currentTheme?.id === 'midnightVelvetMeadow' ? '6px solid rgba(42, 16, 53, 0.9)' : '6px solid rgba(255, 255, 255, 0.9)',
              }}
            />
          </motion.div>
        )}
        </AnimatePresence>

        <button
          type="button"
          className="soft-grow cursor-pointer bg-transparent border-none p-0"
          onClick={() => {
            setIsOpen(!isOpen);
            setShowBubble(false);
          }}
          title="change theme"
        >
          <img
            src={getModalCreature()}
            alt="Change theme"
            className={`floaty object-contain ${
              onBuild
                ? 'w-16 h-16 sm:w-20 sm:h-20'
                : 'w-16 h-16 sm:w-24 sm:h-24 lg:w-32 lg:h-32'
            }`}
            style={{ '--float-y': '-8px', '--float-r': '3deg' }}
          />
        </button>
      </div>
      )}

      {/* Theme selection modal */}
      <AnimatePresence>
        {isOpen && (
          <>
            {/* Backdrop */}
            <motion.div
              className="fixed inset-0 bg-black/30 backdrop-blur-sm z-40 flex items-center justify-center"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsOpen(false)}
            >
              {/* Modal */}
              <motion.div
                role="dialog"
                aria-modal="true"
                aria-label="Choose a theme"
                className="theme-picker backdrop-blur-md rounded-3xl p-6 shadow-2xl"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 14 }}
                style={{
                  maxWidth: '90vw',
                  width: '620px',
                  maxHeight: '90vh',
                  overflowY: 'auto',
                  backgroundColor: currentTheme?.id === 'midnightVelvetMeadow' ? 'rgba(42, 16, 53, 0.9)' : 'rgba(255, 255, 255, 0.9)',
                }}
                onClick={(e) => e.stopPropagation()}
              >
              <div className="relative">
                <h2 className="font-kalnia text-2xl sm:text-3xl lg:text-4xl mb-2 gradient-text text-center">
                  ✧ choose your magic ✧
                </h2>

                <p className="text-center text-xs sm:text-sm mb-4 sm:mb-6" style={{ color: 'var(--text-secondary)' }}>
                  ⋆˚₊‧꒰ა ♡ select a theme ♡ ໒꒱ ‧₊˚⋆
                </p>

                {/* Two columns on larger screens, so every theme fits without
                    scrolling. The pixel theme is the odd one out and swaps the
                    whole layout, so it takes the full bottom row. */}
                <div className="grid grid-cols-1 sm:grid-cols-2 auto-rows-fr gap-3 sm:gap-4">
                  {Object.values(themes).map((theme) => (
                    <ThemeButton
                      key={theme.id}
                      theme={theme}
                      selected={currentTheme.id === theme.id}
                      onSelect={() => {
                        onThemeChange(theme);
                        setIsOpen(false);
                        trackEvent('theme_changed', {
                          theme_id: theme.id,
                          theme_name: theme.name,
                        });
                      }}
                    />
                  ))}
                </div>

                <button
                  type="button"
                  className="text-glow mt-6 w-full py-2 px-4 rounded-full font-medium"
                  style={{
                    background: 'var(--accent-primary)',
                    color: 'white',
                  }}
                  onClick={() => setIsOpen(false)}
                >
                  close ⋆˚✿˖°
                </button>
              </div>
              </motion.div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
};
