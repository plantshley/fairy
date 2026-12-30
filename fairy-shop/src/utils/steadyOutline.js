import { PAD, tracePixels } from './traceOutline';

// Keeps a part's outline the same thickness while the part is resized.
// Parts are small pictures, so their lines are traced once: each one becomes a
// path down its center, with a radius at every point. To draw a part at another
// size, the paths move with the part while their radii follow a separate scale.
// Where a dark area is thicker than a line, the extra thickness is a shape that
// resizes with the part and has the same outline.

const SHRINK = 0.5; // How fast lines thin as a part shrinks: 0 never, 1 as fast as the part.
const TRACE_SIZE = 450; // Longest side of the enlarged copy that gets traced.

// Mostly solid parts with no clear outline. These resize as they are.
const NO_OUTLINE = new Set(['eyes_9', 'eyes_10', 'eyes_12', 'facial_49']);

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

const toArt = (key, traced) => traced && {
  ...traced,
  key,
  fill: maskCanvas(traced.fill, traced.w, traced.h),
  solid: traced.solid && maskCanvas(traced.solid, traced.w, traced.h),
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
    }).then((traced) => toArt(key, traced)).catch((error) => {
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
  const size = Math.min(Math.abs(x), Math.abs(y));
  if (size >= full) return full;
  const roomy = size * (1 + art.gap / (4 * art.lineRadius));
  return Math.min(full * (size / full) ** SHRINK, roomy);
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
const tint = (art, name, color) => remember(tinted, 60, `${art.key} ${name} ${color}`, () => {
  const mask = art[name];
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

// The outline of a part stretched by sx and sy, as shapes to fill.
const outlineShapes = (art, sx, sy, thickness) => {
  const move = (p) => ({ x: p.x * sx, y: p.y * sy, r: p.r * thickness });

  // One shape for all the lines. Every piece turns the same way, so they add up.
  const lines = new Path2D();
  for (const { points, tips, stub } of art.paths) {
    const moved = points.map(move);
    if (stub) {
      moved.forEach((p, i) => {
        p.x = moved[0].x + (points[i].x - points[0].x) * thickness;
        p.y = moved[0].y + (points[i].y - points[0].y) * thickness;
      });
    }
    tips.forEach((tip, i) => {
      if (!tip) return;
      const p = points.at(i ? -1 : 0);
      const at = moved.at(i ? -1 : 0);
      const [dx, dy] = [tip.x * sx, tip.y * sy];
      const back = at.r / Math.hypot(dx, dy);
      at.x += dx * (p.r - back);
      at.y += dy * (p.r - back);
    });
    moved.forEach((p, i) => {
      lines.moveTo(p.x + p.r, p.y);
      lines.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      const q = moved[i + 1];
      const length = q && Math.hypot(q.x - p.x, q.y - p.y);
      if (!length) return;
      const nx = (q.y - p.y) / length;
      const ny = (p.x - q.x) / length;
      lines.moveTo(p.x + nx * p.r, p.y + ny * p.r);
      lines.lineTo(q.x + nx * q.r, q.y + ny * q.r);
      lines.lineTo(q.x - nx * q.r, q.y - ny * q.r);
      lines.lineTo(p.x - nx * p.r, p.y - ny * p.r);
      lines.closePath();
    });
  }

  const solids = new Path2D();
  for (const shape of art.shapes) {
    shape.map(move).forEach((p, i) => (i ? solids.lineTo(p.x, p.y) : solids.moveTo(p.x, p.y)));
    solids.closePath();
  }
  return { lines, solids };
};

/**
 * Draws a traced part, centered on 0,0. The context already has the part's own
 * scale (x by y) applied. width is the part's width before that scale.
 */
export const paintPart = (ctx, art, { width, x, y, lines, color, outlineColor, layers = ['fill', 'outline'] }) => {
  const unit = width / art.width;
  const paintMask = (name, tintColor) => {
    const mask = tint(art, name, tintColor);
    ctx.drawImage(
      mask,
      (-art.width / 2 - PAD / art.zoom) * unit, (-art.height / 2 - PAD / art.zoom) * unit,
      (mask.width / art.zoom) * unit, (mask.height / art.zoom) * unit,
    );
  };
  if (layers.includes('fill')) paintMask('fill', color);
  if (!layers.includes('outline')) return;
  if (art.solid) paintMask('solid', outlineColor);

  const sx = unit * Math.abs(x);
  const sy = unit * Math.abs(y);
  ctx.save();
  ctx.scale(unit / sx, unit / sy);
  ctx.fillStyle = outlineColor;
  ctx.strokeStyle = outlineColor;
  const thickness = unit * lines;
  const shapes = remember(art.shaped, 40, `${sx} ${sy} ${thickness}`, () => outlineShapes(art, sx, sy, thickness));
  ctx.fill(shapes.lines);
  if (art.shapes.length) {
    ctx.lineJoin = 'round';
    ctx.lineWidth = art.lineLimit * thickness * 2;
    ctx.fill(shapes.solids, 'evenodd');
    ctx.stroke(shapes.solids);
  }
  ctx.restore();
};
