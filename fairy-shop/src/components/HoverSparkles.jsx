// Four-point stars that twinkle over a card while it is hovered, shared by the
// Links cards, Shop cards, Gallery categories, and customs buttons. Render it
// inside a `relative` container and pass that container's hover state.
//
// Drawn on a plain canvas so the first stars appear on the frame after the
// pointer arrives. The canvas has no pixels, and nothing runs, until then.
import { useEffect, useRef } from 'react';

const STAR_COUNT = 34;
// The Gallery boxes are much bigger than the cards, so they get more.
const AREA_PER_STAR = 3500; // px²
const MAX_STARS = 90;
const FADE_OUT_MS = 500; // Matches .hover-sparkles in index.css.
const RAINBOW_COLORS = ['#ff3399', '#ff9933', '#ffdd00', '#00d4ff', '#5599ff', '#aa66ff'];

const between = (min, max) => min + Math.random() * (max - min);

// Positions are fractions of the canvas, so stars stay in place if it resizes.
const newStar = (colors) => {
  const x = Math.random();
  const y = Math.random();
  const outward = Math.atan2(y - 0.5, x - 0.5) + between(-0.6, 0.6);
  const speed = between(6, 22); // px per second
  return {
    x,
    y,
    vx: Math.cos(outward) * speed,
    vy: Math.sin(outward) * speed,
    size: between(5, 11),
    angle: between(0, Math.PI),
    spin: between(-0.9, 0.9),
    age: 0,
    life: between(1.1, 2.6),
    color: colors[Math.floor(Math.random() * colors.length)],
  };
};

const drawStar = (ctx, size) => {
  const waist = size * 0.24;
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.quadraticCurveTo(waist, -waist, size, 0);
  ctx.quadraticCurveTo(waist, waist, 0, size);
  ctx.quadraticCurveTo(-waist, waist, -size, 0);
  ctx.quadraticCurveTo(-waist, -waist, 0, -size);
  ctx.fill();
};

const startSparkles = (canvas, colors) => {
  const ctx = canvas.getContext('2d');
  const frameEl = canvas.parentElement; // Clips the canvas to the area in use.
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  let width = frameEl.clientWidth;
  let height = frameEl.clientHeight;
  let roomX = 0;
  let roomY = 0;
  const makeRoom = (w, h) => {
    roomX = w;
    roomY = h;
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
  };
  makeRoom(width, height);

  const starsWanted = () => Math.min(MAX_STARS, Math.max(STAR_COUNT, Math.round((width * height) / AREA_PER_STAR)));
  const stars = Array.from({ length: starsWanted() }, () => {
    const star = newStar(colors);
    star.age = Math.random() * star.life;
    return star;
  });

  const draw = () => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    stars.forEach((star) => {
      const glow = Math.sin((Math.PI * star.age) / star.life) ** 0.6; // Fades at each end, bright between.
      const cos = Math.cos(star.angle) * ratio;
      const sin = Math.sin(star.angle) * ratio;
      ctx.setTransform(cos, sin, -sin, cos, star.x * width * ratio, star.y * height * ratio);
      ctx.globalAlpha = glow;
      ctx.fillStyle = star.color;
      // Shrinks near the edge, so it's never cut off there.
      const room = Math.min(star.x * width, (1 - star.x) * width, star.y * height, (1 - star.y) * height);
      if (room > 0) drawStar(ctx, Math.min(star.size * (0.6 + 0.4 * glow), room));
    });
  };

  let last = performance.now();
  let frame = 0;
  const tick = (now) => {
    const dt = Math.min(Math.max(now - last, 0) / 1000, 0.05);
    last = now;
    stars.forEach((star, i) => {
      star.age += dt;
      if (star.age >= star.life) stars[i] = star = newStar(colors);
      star.x += (star.vx * dt) / (width || 1);
      star.y += (star.vy * dt) / (height || 1);
      star.angle += star.spin * dt;
    });
    draw();
    frame = requestAnimationFrame(tick);
  };
  tick(last);

  // The Gallery boxes widen while they're hovered. Resizing a canvas blanks it,
  // so it only happens when the room runs out, with plenty to spare, and the
  // stars are redrawn before the next paint.
  const observer = new ResizeObserver(() => {
    width = frameEl.clientWidth;
    height = frameEl.clientHeight;
    while (stars.length < starsWanted()) stars.push(newStar(colors));
    if (width > roomX || height > roomY) {
      makeRoom(width > roomX ? width * 2 : roomX, height > roomY ? height * 2 : roomY);
      draw();
    }
  });
  observer.observe(frameEl);

  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    canvas.width = 0;
    canvas.height = 0;
  };
};

export function HoverSparkles({ currentTheme, isHovering, className = '-inset-8 z-10' }) {
  const canvasRef = useRef(null);
  const stopRef = useRef(null);
  const timerRef = useRef(0);
  const enabled = !!currentTheme && currentTheme.layout !== 'pixel';

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !isHovering || document.body.classList.contains('reduce-motion')) return undefined;

    clearTimeout(timerRef.current);
    if (!stopRef.current) {
      const { bgGradientStart, bgGradientMid, bgGradientEnd, accentPrimary, accentSecondary } = currentTheme.colors;
      stopRef.current = startSparkles(canvas, currentTheme.id === 'glitterGroovyRainbow'
        ? RAINBOW_COLORS
        : [bgGradientStart, bgGradientMid, bgGradientEnd, accentPrimary, accentSecondary]);
    }
    canvas.classList.add('is-on');

    return () => {
      canvas.classList.remove('is-on');
      timerRef.current = setTimeout(() => {
        stopRef.current?.();
        stopRef.current = null;
      }, FADE_OUT_MS);
    };
  }, [isHovering, currentTheme]);

  if (!enabled) return null;
  return (
    <div className={`absolute overflow-hidden pointer-events-none ${className}`} aria-hidden="true">
      <canvas ref={canvasRef} width={0} height={0} className="hover-sparkles block max-w-none" />
    </div>
  );
}
