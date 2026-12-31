// The pixel theme's page transitions. Each one hides the page behind pixel art on a
// canvas, waits while the page changes, then uncovers it.
import { PEGASUS_GRID } from './pegasusGrid';

const TAB_COLORS = ['#ff5aaf', '#ffe85c', '#5ce0f0', '#b890e8', '#ff4dff'];
const RAINBOW = ['#ff5aaf', '#ff9ec5', '#ffe85c', '#a8f0c0', '#5ce0f0', '#b890e8', '#ff85c8'];
const PEGASUS_COLORS = { B: '#fff8fc', M: '#ff5aaf', W: '#b0f0fa', w: '#5ce0f0', H: '#5a1f6b', G: '#ffe85c', E: '#5a1f6b', C: '#ff5aaf' };
const OUTLINE = '#5a1f6b';

const clamp = (v) => Math.max(0, Math.min(1, v));
// The same "random" number every time for the same a and b, so nothing flickers.
const noise = (a, b) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

// Little squares in the nav tabs' colors that spread out from where the click was.
const blocks = (width, height, [fromX, fromY]) => {
  const size = width > 700 ? 20 : 13;
  const far = Math.max(...[[0, 0], [width, 0], [0, height], [width, height]].map(([x, y]) => Math.hypot(x - fromX, y - fromY)));
  const cells = [];
  for (let y = 0; y * size < height; y++) {
    for (let x = 0; x * size < width; x++) {
      cells.push({
        x: x * size,
        y: y * size,
        start: (Math.hypot((x + 0.5) * size - fromX, (y + 0.5) * size - fromY) / far) * 0.68 + noise(x, y) * 0.14,
        color: TAB_COLORS[Math.floor(noise(x + 7, y + 3) * TAB_COLORS.length)],
      });
    }
  }
  return (g, cover, open) => {
    for (const { x, y, start, color } of cells) {
      // Each square grows in three steps, then shrinks in three steps.
      const grown = (t) => Math.ceil(clamp((t - start) / 0.18) * 3) / 3;
      const side = Math.ceil(size * (open ? 1 - grown(open) : grown(cover)));
      if (!side) continue;
      const inset = Math.floor((size - side) / 2);
      g.fillStyle = color;
      g.fillRect(x + inset, y + inset, side, side);
    }
  };
};

// How far a heart reaches from its center in one direction, where 1 is its rough radius.
const heartReach = (angle) => {
  const x = Math.cos(angle);
  const y = -Math.sin(angle); // The canvas's y runs down.
  let low = 0;
  let high = 2;
  for (let i = 0; i < 20; i++) {
    const r = (low + high) / 2;
    if ((r * r - 1) ** 3 <= r ** 5 * x * x * y ** 3) low = r;
    else high = r;
  }
  return low;
};

// A heart that closes on the old page and opens on the new one, with rainbow hearts
// and sparkles moving out from it.
const heart = (width, height) => {
  const u = width > 700 ? 12 : 8;
  const cols = Math.ceil(width / u);
  const rows = Math.ceil(height / u);
  const band = u * 6;
  const small = u * 6;
  // The radius of the heart that each square sits on.
  const radius = Array.from({ length: rows }, (_, row) => Float32Array.from({ length: cols }, (__, col) => {
    const x = (col + 0.5) * u - width / 2;
    const y = (row + 0.5) * u - height / 2;
    return Math.hypot(x, y) / heartReach(Math.atan2(y, x));
  }));
  const largest = Math.max(...radius.map((row) => Math.max(...row))) + u;
  // It shrinks, waits as a small heart, then shuts.
  const holeAt = (t) => {
    if (t >= 1) return 0;
    if (t < 0.7) return small + (largest - small) * (1 - t / 0.7) ** 2;
    return t < 0.88 ? small : small * (1 - (t - 0.88) / 0.12);
  };
  const sparkles = Array.from({ length: Math.round((cols * rows) / 130) }, (_, i) => ({
    col: Math.floor(noise(i, 1) * cols),
    row: Math.floor(noise(i, 2) * rows),
    delay: Math.floor(noise(i, 3) * 6),
  }));

  return (g, cover, open, ms) => {
    const hole = Math.round(holeAt(open ? 1 - open : cover) / u) * u;
    const colorAt = (r) => {
      if (r <= hole) return null;
      if (hole && r <= hole + u * 1.5) return '#fff';
      const ring = Math.floor((r - ms * 0.22) / band) % RAINBOW.length;
      return RAINBOW[(ring + RAINBOW.length) % RAINBOW.length];
    };
    radius.forEach((row, y) => {
      let start = 0;
      let color = colorAt(row[0]);
      for (let x = 1; x <= cols; x++) {
        const next = x < cols ? colorAt(row[x]) : undefined;
        if (next === color) continue;
        if (color) {
          g.fillStyle = color;
          g.fillRect(start * u, y * u, (x - start) * u, u);
        }
        start = x;
        color = next;
      }
    });
    g.fillStyle = '#fff';
    for (const { col, row, delay } of sparkles) {
      if (radius[row][col] < hole + u * 4) continue;
      // Each sparkle goes dot, star, dot, then off.
      const step = (Math.floor(ms / 110) + delay) % 6;
      if (step > 2) continue;
      g.fillRect(col * u, row * u, u, u);
      if (step !== 1) continue;
      g.fillRect((col - 1) * u, row * u, u * 3, u);
      g.fillRect(col * u, (row - 1) * u, u, u * 3);
    }
  };
};

// The pegasus runs across, and its rainbow trail hides the page.
const stardust = (width, height) => {
  const wide = width > 700;
  const u = wide ? 12 : 8;
  const stripes = RAINBOW.length * 2;
  const stripe = height / stripes;
  const jag = (i) => Math.floor(noise(i, 5) * 5) * u * 1.5;
  const snap = (v) => Math.round(v / u) * u;
  const far = width + u * 10;
  const px = Math.round((height * (wide ? 0.42 : 0.2)) / PEGASUS_GRID.length);
  const outline = Math.ceil(px / 2);

  return (g, cover, open, ms) => {
    const step = Math.floor(ms / 100) % 2;
    const lead = snap(cover * far);
    const tail = open ? snap(open * far) : -Infinity;
    for (let i = 0; i < stripes; i++) {
      const left = Math.max(0, tail - jag(i));
      const right = lead - jag(i + 20);
      if (right <= left) continue;
      g.fillStyle = RAINBOW[i >> 1];
      g.fillRect(left, Math.floor(i * stripe), right - left, Math.ceil(stripe) + 1);
    }
    g.fillStyle = '#fff';
    for (let i = 0; i < 40; i++) {
      const x = snap(noise(i, 1) * width);
      if (x < lead - u * 9 && x > tail + u && (i + step) % 3) g.fillRect(x, snap(noise(i, 2) * height), u, u);
    }
    if (cover === 1) return;
    const left = lead - px * 9;
    const top = Math.round(height / 2 - px * (7 + step));
    for (const outlining of [true, false]) {
      PEGASUS_GRID.forEach((row, y) => [...row].forEach((letter, x) => {
        if (letter === '.') return;
        const stride = y > 10 ? ((x % 4 < 2) === !!step ? 1 : -1) * (y - 10) * 0.5 : 0;
        const X = left + Math.round((x + stride) * px);
        const Y = top + y * px;
        if (outlining) {
          g.fillStyle = OUTLINE;
          g.fillRect(X - outline, Y, px + outline * 2, px);
          g.fillRect(X, Y - outline, px, px + outline * 2);
        } else {
          g.fillStyle = PEGASUS_COLORS[letter];
          g.fillRect(X, Y, px, px);
        }
      }));
    }
  };
};

const LONGEST_STEP = 50;
const LONGEST_SETTLE = 1000;

// Milliseconds to hide the old page, to stay closed (at least), and to show the new one.
const EFFECTS = {
  blocks: { paint: blocks, times: [600, 80, 600] },
  heart: { paint: heart, times: [720, 180, 720] },
  stardust: { paint: stardust, times: [1120, 60, 860] },
};

/**
 * Plays an effect over the whole window. Once the page is hidden it calls
 * whileHidden, and it stays closed until that finishes. `from` is where blocks
 * spread from. Resolves when the canvas is gone.
 */
export const playPageCover = (effect, from, whileHidden) => new Promise((resolve) => {
  const canvas = document.createElement('canvas');
  const width = canvas.width = window.innerWidth;
  const height = canvas.height = window.innerHeight;
  canvas.setAttribute('aria-hidden', 'true');
  canvas.className = 'page-cover';
  document.body.append(canvas);

  const g = canvas.getContext('2d');
  const { paint, times: [hide, stay, show] } = EFFECTS[effect];
  const draw = paint(width, height, from);
  let last = null;
  let ms = 0;
  let hiddenAt = null;
  let changed = false;
  let openAt = null;
  let smoothFrames = 0;
  let waited = 0;

  const tick = (now) => {
    // A slow frame pauses the effect, so it doesn't skip ahead.
    const passed = last === null ? 0 : now - last;
    last = now;
    ms += Math.min(passed, LONGEST_STEP);
    // The new page can be busy at first, so it opens once a few frames are smooth.
    smoothFrames = changed && passed < LONGEST_STEP ? smoothFrames + 1 : 0;
    if (changed) waited += passed;
    if (changed && openAt === null && ms - hiddenAt >= stay && (smoothFrames > 3 || waited > LONGEST_SETTLE)) openAt = ms;
    const open = openAt === null ? 0 : clamp((ms - openAt) / show);
    if (open === 1) {
      canvas.remove();
      resolve();
      return;
    }
    g.clearRect(0, 0, width, height);
    draw(g, clamp(ms / hide), open, ms);
    if (hiddenAt === null && ms >= hide) {
      hiddenAt = ms;
      // After this frame is on the screen.
      requestAnimationFrame(() => {
        Promise.resolve().then(whileHidden).catch(() => {}).then(() => { changed = true; });
      });
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
});
