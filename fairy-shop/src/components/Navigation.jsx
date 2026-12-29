import { getAssetPath } from '../utils/assetPath';

const tabs = [
  { id: 'home', label: 'home', icon: getAssetPath('/house.webp') },
  { id: 'shop', label: 'shop', icon: getAssetPath('/rich.webp') },
  { id: 'links', label: 'links', icon: getAssetPath('/moon.webp') },
  { id: 'gallery', label: 'gallery', icon: getAssetPath('/rainbow.webp') },
  { id: 'build', label: 'build', icon: getAssetPath('/visualis.webp') },
];

export const Navigation = ({ activeTab, onTabChange, currentTheme }) => {
  // Hide navigation entirely on the build page — hamburger menu is the only nav there.
  if (activeTab === 'build') {
    return null;
  }

  const getThemeEmoji = () => {
    switch (currentTheme?.id) {
      case 'twinkleFairyDream':
        return '🌷';
      case 'glitterGroovyRainbow':
        return '🌈';
      case 'celestialAngelicClouds':
        return '🤍';
      case 'crystalSeasideGarden':
        return '🌊';
      case 'midnightVelvetMeadow':
        return '🥀';
      case 'sweetCherryLove':
        return '🍒';
      case 'pixelPegasusOasis':
        return '🦄';
      default:
        return '💕';
    }
  };

  return (
    <>
      {/* Desktop Navigation - hidden on mobile */}
      <nav className="fixed left-2 bottom-2 lg:bottom-auto lg:top-1/2 lg:-translate-y-1/2 z-30 hidden landscape:block lg:block">
        <div
          className="backdrop-blur-md rounded-2xl shadow-2xl p-1 space-y-0.5"
          style={{
            backgroundColor: currentTheme?.id === 'midnightVelvetMeadow' ? 'rgba(42, 16, 53, 0.8)' : 'rgba(255, 255, 255, 0.8)',
          }}
        >
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              aria-current={activeTab === tab.id ? 'page' : undefined}
              className="nav-tab w-full px-0.5 py-1 rounded-xl font-medium text-left flex items-center gap-1"
              onClick={() => onTabChange(tab.id)}
            >
              <img src={tab.icon} alt="" className="w-6 h-6 lg:w-8 lg:h-8 object-contain" />
              <span className="text-xs lg:text-sm whitespace-nowrap font-bonbon tracking-wider">{tab.label}</span>
              {/* Every tab holds a spot for the emoji, so the panel stays one width. */}
              <span aria-hidden="true" className={`ml-auto pl-1 text-xs lg:text-base ${activeTab === tab.id ? 'fade-in' : 'invisible'}`}>
                {getThemeEmoji()}
              </span>
            </button>
          ))}
        </div>
      </nav>

      {/* Mobile Navigation - bottom tab bar */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 landscape:hidden lg:hidden">
        <div
          className="backdrop-blur-md shadow-2xl border-t-2"
          style={{
            backgroundColor: currentTheme?.id === 'midnightVelvetMeadow' ? 'rgba(42, 16, 53, 0.9)' : 'rgba(255, 255, 255, 0.9)',
            borderColor: currentTheme?.id === 'midnightVelvetMeadow' ? 'rgba(42, 16, 53, 0.5)' : 'rgba(255, 255, 255, 0.5)',
          }}
        >
          <div className="flex justify-around items-center p-2">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                aria-current={activeTab === tab.id ? 'page' : undefined}
                className="nav-tab flex flex-col items-center gap-1 p-2 rounded-xl flex-1"
                onClick={() => onTabChange(tab.id)}
              >
                <img src={tab.icon} alt="" className="w-6 h-6 object-contain" />
                <span className="text-xs font-bonbon">{tab.label}</span>
              </button>
            ))}
          </div>
        </div>
      </nav>
    </>
  );
};
