import { motion } from 'framer-motion';
import { Sparkle } from '../components/Sparkle';
import { TextReveal } from '../components/TextReveal';
import { getAssetPath } from '../utils/assetPath';
import { pageExit } from '../utils/pageTransition';

// Theme-specific header art. The middle image (Scootaloo) is constant; the
// outer two swap per theme. Any theme not listed here keeps the defaults below.
// `size` is optional and overrides the slot's default width/height classes for
// art that reads too small at the shared size.
const PUPPER_SIZE = 'w-20 h-20 sm:w-24 sm:h-24 md:w-36 md:h-36';

const HEADER_ART = {
  glitterGroovyRainbow: { left: { src: '/pupper1.webp', alt: 'Pupper', size: PUPPER_SIZE }, right: { src: '/sparkle bun2.webp', alt: 'Sparkle bunny' } },
  celestialAngelicClouds: { left: { src: '/cutie-wizard1.webp', alt: 'Cutie Wizard' } },
  sweetCherryLove: {
    left: { src: '/cutie-wizard1.webp', alt: 'Cutie Wizard' },
    right: { src: '/lil demon.webp', alt: 'Lil demon' },
  },
  // crystalSeasideGarden: { right: { src: '/lil kitty1.webp', alt: 'Lil kitty' } },
  midnightVelvetMeadow: {
    left: { src: '/lil spooky2.webp', alt: 'Lil spooky' },
    right: { src: '/sparkle bun2.webp', alt: 'Sparkle bunny' },
  },
};

const LEFT_SIZE = 'w-16 h-16 sm:w-20 sm:h-20 md:w-28 md:h-28';
const RIGHT_SIZE = 'w-14 h-14 sm:w-16 sm:h-16 md:w-24 md:h-24';

// Each image and emoji floats on its own slow rhythm, as on milkberry-moon.
const RHYTHMS = [
  { '--float-t': '7s', '--float-d': '0s' },
  { '--float-t': '8.5s', '--float-d': '-3s' },
  { '--float-t': '7.6s', '--float-d': '-5.2s' },
];

const DEFAULT_LEFT_ART = { src: '/cutie-wizard-star1.webp', alt: 'Cutie Wizard Star' };
const DEFAULT_RIGHT_ART = { src: '/sparkle-bun1.webp', alt: 'Sparkle bunny' };

export const Home = ({ currentTheme }) => {
  const getThemeEmojis = () => {
    switch (currentTheme?.id) {
      case 'twinkleFairyDream':
        return ['🪻', '🦋', '🌷'];
      case 'glitterGroovyRainbow':
        return ['✨', '🌈', '🦄'];
      case 'celestialAngelicClouds':
        return ['🤍', '☁️', '🕊️'];
      case 'crystalSeasideGarden':
        return ['🫧', '🪸', '💎'];
      case 'midnightVelvetMeadow':
        return ['🔮', '🥀', '🌙'];
      default:
        return ['🍒', '🍰', '🌹'];
    }
  };

  const themeEmojis = getThemeEmojis();

  const headerArt = HEADER_ART[currentTheme?.id] || {};
  const leftArt = headerArt.left || DEFAULT_LEFT_ART;
  const rightArt = headerArt.right || DEFAULT_RIGHT_ART;
  const heroArt = [
    { ...leftArt, size: leftArt.size || LEFT_SIZE },
    { src: '/scootaloo1.webp', alt: 'Scootaloo', size: LEFT_SIZE },
    { ...rightArt, size: rightArt.size || RIGHT_SIZE },
  ];

  return (
    <motion.div
      className="page-enter w-full h-full flex flex-col items-center justify-center p-4 sm:p-6 lg:p-8 pb-20 lg:pb-8"
      {...pageExit}
    >
      <div className="text-center space-y-4 sm:space-y-6 md:space-y-8 max-w-6xl w-full px-4 sm:px-6 lg:px-8">
        {/* Floating image header: the images fade in one after another */}
        <div className="flex justify-center gap-4 sm:gap-6 md:gap-8 items-center">
          {heroArt.map((art, i) => (
            <div key={art.src} className="fade-in" style={{ '--d': `${i * 350}ms` }}>
              <img
                src={getAssetPath(art.src)}
                alt={art.alt}
                className={`floaty ${art.size} object-contain`}
                style={RHYTHMS[i]}
              />
            </div>
          ))}
        </div>

        {/* Main title */}
        <h1
          className="font-kalnia text-3xl sm:text-4xl md:text-5xl lg:text-6xl leading-tight text-center relative z-10"
          style={{ paddingBottom: '8px' }}
        >
          <Sparkle count={15} />
          <TextReveal text="fairykun ♡ kirametki" gradient delay={250} />
        </h1>

        {/* Subtitle */}
        <p
          className="text-base sm:text-lg md:text-xl lg:text-2xl font-medium text-center font-bonbon tracking-wider px-2"
          style={{ color: 'var(--text-primary)' }}
        >
          <TextReveal text="˚꒰ა ♡ welcome to fairy's magical realm of visual art & creaturely crochet ⋆˚✿˖°" delay={700} />
        </p>

        {/* Description */}
        <div
          className="rise-in backdrop-blur-md rounded-3xl p-4 sm:p-6 shadow-xl"
          style={{
            backgroundColor: currentTheme?.id === 'midnightVelvetMeadow' ? 'rgba(42, 16, 53, 0.8)' : 'rgba(255, 255, 255, 0.8)',
            '--d': '500ms',
          }}
        >
          <p className="text-sm sm:text-base leading-relaxed text-center" style={{ color: 'var(--text-secondary)' }}>
            In this twinkling realm where strength meets serenity, fairy weave threads of whimsy into 
            creaturely companions and paint dreams with glittering stardust✧･ﾟ⋆｡°🌷🌈
            By dawn, she's a powerlifter divining strength and sculpting muscles, and by day an environmental engineer, 
            channeling the earth's rhythms into sustainable magic. Through her autistic lens, she can fathom patterns 
            hidden to many, transforming hyperfocus into cascading streams of art & research. At fairy's nexus, every creation blooms 
            from the kaleidoscopic harmony that binds fae with factuality ⋆｡✩｡°⁺₊♡ ⋆
          </p>
        </div>

        {/* Floating emojis */}
        <div className="fade-in flex justify-center gap-4 sm:gap-6 text-3xl sm:text-4xl md:text-5xl" style={{ '--d': '800ms' }}>
          {themeEmojis.map((emoji, i) => (
            <span key={emoji} className="floaty inline-block" style={{ ...RHYTHMS[i], '--float-r': '7deg' }}>
              {emoji}
            </span>
          ))}
        </div>

        {/* Call to action */}
        <p className="fade-in text-xs px-2 text-center" style={{ color: 'var(--text-secondary)', '--d': '1000ms' }}>
          <span className="hidden lg:inline">˚₊‧꒰ა  Use the navigation on the left to explore and click the friend to the right to customize the theme ໒꒱ ‧₊˚</span>
          <span className="lg:hidden">˚₊‧꒰ა  Use the navigation below to explore and tap the friend to customize the theme ໒꒱ ‧₊˚</span>
        </p>
      </div>
    </motion.div>
  );
};
