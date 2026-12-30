// Finds what's drawn where on the Build page's canvas, by painting items onto a
// small hidden canvas and checking its pixels.
// A scene is { order, targets, drawings }:
//   order     IDs from the back to the front (see stacking.js)
//   targets   Map of part ID or BODY to { x, y, sx, sy, rotation, width, height, mask, paint }
//             (paint draws a resized part, whose mask is still the original art)
//   drawings  Map of groupId to { lines }
import { drawingColors, inkBounds, plainColor } from './drawings';
import { BODY } from './stacking';

const VISIBLE_ALPHA = 10;

const scratch = [];
// Cleared canvases that are only read back, never shown.
const scratchContext = (index, width, height) => {
  scratch[index] ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const ctx = scratch[index];
  ctx.canvas.width = width; // Setting the size also clears it.
  ctx.canvas.height = height;
  return ctx;
};

/** Strokes lines in order. Erasers cut whatever is on the canvas already. */
export const strokeLines = (ctx, lines, { dots = true } = {}) => {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const line of lines) {
    const { points } = line;
    if (points.length === 2 && !dots) continue;
    ctx.globalCompositeOperation = line.eraser ? 'destination-out' : 'source-over';
    ctx.strokeStyle = line.color;
    ctx.fillStyle = line.color;
    ctx.lineWidth = line.size;
    ctx.beginPath();
    if (points.length === 2) {
      ctx.arc(points[0], points[1], line.size / 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.moveTo(points[0], points[1]);
      for (let i = 2; i + 1 < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
      ctx.stroke();
    }
  }
  ctx.globalCompositeOperation = 'source-over';
};

const paintItem = (ctx, scene, id) => {
  const target = scene.targets.get(id);
  if (target) {
    ctx.save();
    ctx.translate(target.x, target.y);
    ctx.rotate(((target.rotation || 0) * Math.PI) / 180);
    ctx.scale(target.sx, target.sy);
    if (target.paint) target.paint(ctx);
    else ctx.drawImage(target.mask, -target.width / 2, -target.height / 2, target.width, target.height);
    ctx.restore();
    return;
  }
  // The canvas leaves out lines with a single point, so they can't be picked.
  const drawing = scene.drawings.get(id);
  if (drawing) strokeLines(ctx, drawing.lines, { dots: false });
};

/** Whether a part or the body has anything drawn at a point. */
export const targetCovers = (target, x, y) => {
  const ctx = scratchContext(0, 1, 1);
  ctx.setTransform(1, 0, 0, 1, 0.5 - x, 0.5 - y);
  paintItem(ctx, { targets: new Map([[BODY, target]]) }, BODY);
  return ctx.getImageData(0, 0, 1, 1).data[3] > VISIBLE_ALPHA;
};

const itemBounds = (scene, id) => {
  const target = scene.targets.get(id);
  if (!target) return inkBounds(scene.drawings.get(id)?.lines ?? []);
  const angle = ((target.rotation || 0) * Math.PI) / 180;
  const cos = Math.abs(Math.cos(angle));
  const sin = Math.abs(Math.sin(angle));
  const w = Math.abs(target.width * target.sx);
  const h = Math.abs(target.height * target.sy);
  const width = w * cos + h * sin;
  const height = w * sin + h * cos;
  return { x: target.x - width / 2, y: target.y - height / 2, width, height };
};

// Screen pixels from a point to the closest visible part of an item: 0 when it's
// right there, Infinity when it's farther than reach.
const distanceTo = (scene, id, { x, y }, scale, reach) => {
  const box = itemBounds(scene, id);
  const margin = reach / scale;
  if (!box || x < box.x - margin || y < box.y - margin || x > box.x + box.width + margin || y > box.y + box.height + margin) return Infinity;
  const middle = Math.ceil(reach);
  const size = middle * 2 + 1;
  const ctx = scratchContext(0, size, size);
  ctx.setTransform(scale, 0, 0, scale, middle + 0.5 - x * scale, middle + 0.5 - y * scale);
  paintItem(ctx, scene, id);
  const { data } = ctx.getImageData(0, 0, size, size);
  let closest = Infinity;
  for (let i = 0; i < size * size; i++) {
    if (data[i * 4 + 3] <= VISIBLE_ALPHA) continue;
    closest = Math.min(closest, Math.hypot((i % size) - middle, Math.floor(i / size) - middle));
  }
  return closest <= reach ? closest : Infinity;
};

/**
 * What a tap at a point can pick, from the front to the back: { id, hidden }.
 * An item with something drawn there comes before one that's only close by. The
 * body can't be picked, and items covered by it are marked hidden.
 */
export const itemsAt = (scene, point, { scale = 1, reach = 12 } = {}) => {
  const body = scene.order.indexOf(BODY);
  const measure = (ids) => ids.reverse().map((id) => ({ id, distance: distanceTo(scene, id, point, scale, reach) }));
  const there = (items) => items.filter((item) => item.distance === 0);
  const closest = (items) => items.filter((item) => item.distance < Infinity).sort((a, b) => a.distance - b.distance).slice(0, 1);
  const list = (items, hidden) => items.map(({ id }) => ({ id, hidden }));

  const front = measure(scene.order.slice(body + 1));
  const behind = measure(scene.order.slice(0, body));
  if (distanceTo(scene, BODY, point, scale, 0) === 0) {
    const onBody = there(front).length ? there(front) : closest(front);
    const covered = there(behind);
    if (!onBody.length && !covered.length) return list(closest(behind), true);
    return [...list(onBody, false), ...list(covered, true)];
  }
  const all = [...front, ...behind];
  return list(there(all).length ? there(all) : closest(all), false);
};

/** Whether two items have anything drawn in the same place. */
export const itemsOverlap = (scene, a, b) => {
  const one = itemBounds(scene, a);
  const other = itemBounds(scene, b);
  if (!one || !other) return false;
  const x = Math.max(one.x, other.x);
  const y = Math.max(one.y, other.y);
  const width = Math.min(one.x + one.width, other.x + other.width) - x;
  const height = Math.min(one.y + one.height, other.y + other.height) - y;
  if (width <= 0 || height <= 0) return false;
  const scale = Math.min(2, 300 / Math.max(width, height));
  const w = Math.ceil(width * scale);
  const h = Math.ceil(height * scale);
  const [ctx, otherCtx] = [a, b].map((id, i) => {
    const context = scratchContext(i, w, h);
    context.setTransform(scale, 0, 0, scale, -x * scale, -y * scale);
    paintItem(context, scene, id);
    return context;
  });
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(otherCtx.canvas, 0, 0);
  const { data } = ctx.getImageData(0, 0, w, h);
  for (let i = 3; i < data.length; i += 4) if (data[i] > 40) return true;
  return false;
};

/** The colors in a drawing, leaving out any that are completely erased. */
export const visibleColors = (lines) => {
  const colors = drawingColors(lines);
  const box = inkBounds(lines);
  if (!box || !lines.some((line) => line.eraser)) return colors;
  const scale = Math.min(1, 500 / Math.max(box.width, box.height));
  const width = Math.ceil(box.width * scale);
  const height = Math.ceil(box.height * scale);
  return colors.filter((color) => {
    const ctx = scratchContext(0, width, height);
    ctx.setTransform(scale, 0, 0, scale, -box.x * scale, -box.y * scale);
    strokeLines(ctx, lines.filter((line) => line.eraser || plainColor(line.color) === color), { dots: false });
    const { data } = ctx.getImageData(0, 0, width, height);
    for (let i = 3; i < data.length; i += 4) if (data[i] > 40) return true;
    return false;
  });
};
