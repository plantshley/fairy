import { useEffect, useState } from 'react';

// Animations live in index.css so they run off the main thread. Negative delays
// start each one partway through instead of all together.
const at = (x, y, delay) => ({ left: `${x}%`, top: `${y}%`, animationDelay: `-${delay}s` });

const Sparkle = ({ delay = 0, x, y }) => (
  <div
    className="absolute w-2 h-2 rounded-full bg-twinkle"
    style={{
      ...at(x, y, delay),
      background: 'var(--sparkle-color)',
      boxShadow: '0 0 10px var(--sparkle-color)',
    }}
  />
);

const Cloud = ({ delay = 0, x, y, emoji }) => (
  <div className="absolute text-2xl bg-cloud" style={at(x, y, delay)}>{emoji}</div>
);

const Heart = ({ delay = 0, x, y, emoji }) => (
  <div className="absolute text-2xl bg-heart" style={at(x, y, delay)}>{emoji}</div>
);

export const AnimatedBackground = ({ themeEmojis = ['💖', '🌸', '✨', '☁️', '🦋', '💗'] }) => {
  const [sparkles, setSparkles] = useState([]);
  const [clouds, setClouds] = useState([]);
  const [hearts, setHearts] = useState([]);

  useEffect(() => {
    // Generate random positions for sparkles
    const newSparkles = Array.from({ length: 30 }, (_, i) => ({
      id: i,
      x: Math.random() * 100,
      y: Math.random() * 100,
      delay: Math.random() * 4,
    }));
    setSparkles(newSparkles);

    // Generate clouds
    const newClouds = Array.from({ length: 8 }, (_, i) => ({
      id: i,
      x: Math.random() * 100,
      y: Math.random() * 80,
      delay: Math.random() * 9,
      emoji: themeEmojis[i % themeEmojis.length],
    }));
    setClouds(newClouds);

    // Generate hearts
    const newHearts = Array.from({ length: 12 }, (_, i) => ({
      id: i,
      x: Math.random() * 100,
      y: Math.random() * 100,
      delay: Math.random() * 7,
      emoji: themeEmojis[(i + 3) % themeEmojis.length],
    }));
    setHearts(newHearts);
  }, [themeEmojis]);

  return (
    <div className="fixed inset-0 -z-10 overflow-hidden">
      <div className="animated-gradient-bg" />
      {sparkles.map((sparkle) => (
        <Sparkle key={sparkle.id} x={sparkle.x} y={sparkle.y} delay={sparkle.delay} />
      ))}
      {clouds.map((cloud) => (
        <Cloud key={cloud.id} x={cloud.x} y={cloud.y} delay={cloud.delay} emoji={cloud.emoji} />
      ))}
      {hearts.map((heart) => (
        <Heart key={heart.id} x={heart.x} y={heart.y} delay={heart.delay} emoji={heart.emoji} />
      ))}
    </div>
  );
};
