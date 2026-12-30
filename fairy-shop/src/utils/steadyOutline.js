import { PAD, tracePixels } from './traceOutline';

// Keeps a part's outline steady while the part is resized.
// Parts are small pictures, so the edges of their ink are traced once, as paths
// that know which way is into the ink and how thick it is there. To draw a part
// at another size, the edges move with the part, then into the ink until the
// lines are as thick as they should be. Areas thicker than a line move only as
// far as the lines do, so they resize with the part.

const SHRINK = 0.5; // How fast lines thin as a part shrinks: 0 never, 1 as fast as the part.
const SHRINK_FACE = 0.62; // The same, for eyes, noses, and mouths.
const GROW = 0.5; // How fast lines thicken as a part grows.
const THICK = 0.095; // Outlines this thick for the size of their part don't thicken as it grows.
const TRACE_SIZE = 450; // Longest side of the enlarged copy that gets traced.

// Mostly solid parts with no clear outline. These resize as they are.
const NO_OUTLINE = new Set(['eyes_9', 'eyes_10', 'eyes_12', 'facial_49']);
// Other parts whose outlines don't thicken.
const STEADY = new Set(['acc-horn1', 'acc-horn2', 'facial-mouth3', 'facial_16', 'facial_17', 'facial_18', 'facial_29', 'facial_31']);

// crop is the art's rectangle in the image.
const enlarge = (image, crop, type) => {
  const zoom = Math.max(1.5, Math.min(4, TRACE_SIZE / Math.max(crop.w, crop.h)));
  const canvas = document.createElement('canvas');
  const w = canvas.width = Math.ceil(crop.w * zoom) + PAD * 2;
  const h = canvas.height = Math.ceil(crop.h * zoom) + PAD * 2;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, crop.x, crop.y, crop.w, crop.h, PAD, PAD, crop.w * zoom, crop.h * zoom);
  return { data: ctx.getImageData(0, 0, w, h).data, w, h, zoom, crop, type };
};

const maskCanvas = (alphas, w, h) => {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const picture = ctx.createImageData(w, h);
  alphas.forEach((alpha, i) => { picture.data[i * 4 + 3] = alpha; });
  ctx.putImageData(picture, 0, 0);
  return canvas;
};

const toArt = (key, type, traced) => traced && {
  ...traced,
  key,
  isFace: /^(eyes|facial)/.test(type),
  isThick: STEADY.has(type) || (traced.lineRadius * 2) / Math.sqrt(traced.width * traced.height) >= THICK,
  fill: maskCanvas(traced.fill, traced.w, traced.h),
  shaped: new Map(),
};

// Tracing takes long enough to freeze a phone, so a worker does it. Browsers that
// can't start one trace on the page instead.
let worker;
const jobs = new Map();
const traceHere = ({ pixels, done }) => {
  try {
    done(tracePixels(pixels));
  } catch (error) {
    console.error('Failed to trace a part:', error);
    done(null);
  }
};
const startWorker = () => {
  try {
    worker = new Worker(new URL('./outlineWorker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data: { key, traced } }) => {
      jobs.get(key)?.done(traced);
      jobs.delete(key);
    };
    worker.onerror = worker.onmessageerror = () => {
      worker = null;
      jobs.forEach(traceHere);
      jobs.clear();
    };
  } catch {
    worker = null;
  }
};

const loading = new Map();

/** Resolves to a part's traced art, or null for a part that resizes as it is. */
export const loadOutline = (key, image, crop, type) => {
  if (NO_OUTLINE.has(type)) return Promise.resolve(null);
  if (!loading.has(key)) {
    if (worker === undefined) startWorker();
    loading.set(key, new Promise((done) => {
      const pixels = enlarge(image, crop, type);
      if (!worker) {
        setTimeout(() => traceHere({ pixels, done }));
        return;
      }
      jobs.set(key, { pixels, done });
      worker.postMessage({ key, pixels });
    }).then((traced) => toArt(key, type, traced)).catch((error) => {
      console.error('Failed to trace a part:', error);
      loading.delete(key); // Adding the part again tries again.
      return null;
    }));
  }
  return loading.get(key);
};

/** The scale to draw outlines at, for a part at scale x by y whose art is at artScale. */
export const outlineScale = (art, x, y, artScale) => {
  const full = Math.min(Math.abs(artScale.x), Math.abs(artScale.y));
  const sides = [Math.abs(x / artScale.x), Math.abs(y / artScale.y)];
  const shrunk = Math.min(1, ...sides);
  const grown = Math.max(1, Math.sqrt(sides[0] * sides[1]));
  const lines = full * shrunk ** (art.isFace ? SHRINK_FACE : SHRINK) * grown ** (art.isThick ? 0 : GROW);
  // A squashed part has less room between its lines.
  const roomy = Math.min(Math.abs(x), Math.abs(y)) * (1 + art.gap / (4 * art.lineRadius));
  return Math.min(lines, roomy);
};

// Keeps what make() returns for the last keys used.
const remember = (kept, limit, key, make) => {
  const value = kept.get(key) ?? make();
  kept.delete(key);
  kept.set(key, value);
  if (kept.size > limit) kept.delete(kept.keys().next().value);
  return value;
};

// Phones limit how much memory canvases can use, so all the parts share these.
const tinted = new Map();
const tintedFill = (art, color) => remember(tinted, 60, `${art.key} ${color}`, () => {
  const mask = art.fill;
  const canvas = document.createElement('canvas');
  canvas.width = mask.width;
  canvas.height = mask.height;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, mask.width, mask.height);
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(mask, 0, 0);
  return canvas;
});

// Curves through the middles between points, so big parts have no flat spots.
const addCurve = (path, points) => {
  const middle = (a, b) => [(a.x + b.x) / 2, (a.y + b.y) / 2];
  path.moveTo(...middle(points.at(-1), points[0]));
  points.forEach((p, i) => path.quadraticCurveTo(p.x, p.y, ...middle(p, points[(i + 1) % points.length])));
  path.closePath();
};

// The ink of a part stretched by sx and sy, with lines at a scale of thickness.
const outlineShapes = (art, sx, sy, thickness) => {
  // Edges only move into the ink. Thicker lines than that get a stroke around them.
  const scale = Math.min(thickness, sx, sy);
  // How far an edge moves, for ink with half thickness r that faces x, y.
  const move = (x, y, r) => {
    const length = Math.hypot(x / sx, y / sy) || 1;
    return { x: r * (x * sx - (x / sx / length) * scale), y: r * (y * sy - (y / sy / length) * scale) };
  };
  // How far a corner moves, so it stays where its two sides meet.
  const moveCorner = ({ sides, room }) => {
    const [a, b] = sides.map(({ x, y, r }) => {
      const length = Math.hypot(x / sx, y / sy) || 1;
      const [nx, ny] = [x / sx / length, y / sy / length];
      const by = move(x, y, r);
      return { nx, ny, far: by.x * nx + by.y * ny };
    });
    const cross = a.nx * b.ny - a.ny * b.nx;
    if (Math.abs(cross) < 0.2) return null; // The sides are too close to parallel.
    const [x, y] = [(a.far * b.ny - b.far * a.ny) / cross, (b.far * a.nx - a.far * b.nx) / cross];
    // The other side of the line moves in too, and the line needs room between them.
    // With too little room, the corner gets rounder instead.
    const least = Math.max(Math.abs(a.far), Math.abs(b.far));
    const most = (room.ink - room.r) * Math.hypot(room.x * sx, room.y * sy) - room.r * scale;
    const far = Math.hypot(x, y);
    const sharp = far > most && far > least ? Math.max(0, (most - least) / (far - least)) : 1;
    return { x, y, sharp };
  };
  const cornerMoves = new Map(); // The points around a corner share its data.
  const lines = new Path2D();
  const loose = new Path2D();
  for (const shape of art.shapes) {
    addCurve(shape.loose ? loose : lines, shape.points.map((p) => {
      const moved = { x: p.x * sx, y: p.y * sy };
      if (shape.loose) return moved;
      const into = move(p.nx, p.ny, p.r);
      if (p.join && !cornerMoves.has(p.join.sides)) cornerMoves.set(p.join.sides, moveCorner(p.join));
      const corner = p.join && cornerMoves.get(p.join.sides);
      const amount = corner ? p.join.amount * corner.sharp : 0;
      moved.x -= into.x * (1 - amount) + (corner?.x ?? 0) * amount;
      moved.y -= into.y * (1 - amount) + (corner?.y ?? 0) * amount;
      if (p.tip) {
        const back = move(p.tip.x, p.tip.y, p.tip.r);
        moved.x += back.x * p.tip.amount;
        moved.y += back.y * p.tip.amount;
      }
      return moved;
    }));
  }
  return { lines, loose, stroke: (thickness - scale) * art.lineRadius * 2 };
};

/**
 * Draws a traced part, centered on 0,0. The context already has the part's own
 * scale (x by y) applied. width is the part's width before that scale.
 */
export const paintPart = (ctx, art, { width, x, y, lines, color, outlineColor, layers = ['fill', 'outline'] }) => {
  const unit = width / art.width;
  if (layers.includes('fill')) {
    const fill = tintedFill(art, color);
    ctx.drawImage(
      fill,
      (-art.width / 2 - PAD / art.zoom) * unit, (-art.height / 2 - PAD / art.zoom) * unit,
      (fill.width / art.zoom) * unit, (fill.height / art.zoom) * unit,
    );
  }
  if (!layers.includes('outline')) return;

  const sx = unit * Math.abs(x);
  const sy = unit * Math.abs(y);
  ctx.save();
  ctx.scale(unit / sx, unit / sy);
  ctx.fillStyle = outlineColor;
  ctx.strokeStyle = outlineColor;
  const thickness = unit * lines;
  const shapes = remember(art.shaped, 40, `${sx} ${sy} ${thickness}`, () => outlineShapes(art, sx, sy, thickness));
  ctx.fill(shapes.lines, 'evenodd');
  ctx.fill(shapes.loose, 'evenodd');
  if (shapes.stroke > 0.01) {
    ctx.lineJoin = 'round';
    ctx.lineWidth = shapes.stroke;
    ctx.stroke(shapes.lines);
  }
  ctx.restore();
};
