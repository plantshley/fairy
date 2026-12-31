// Everything drawn between turning drawing on and turning it off is one drawing.
// Its lines share a groupId and a zIndex:
//   { points, color, size, eraser, groupId, zIndex, strokeId }
// An eraser stroke puts its own copy in each drawing it touches, so the erased
// part stays put when that drawing moves. The copies share a strokeId.
// Strokes that stay inside a part have attachedTo instead of a groupId. They
// belong to the part, so nothing here except the eraser functions touches them.
import { BODY, restack } from './stacking';

const LEGACY_GROUP = 'legacy';
export const DESIGN_VERSION = 3;

export const isGroupLine = (line) => !line.attachedTo && !line.eraseAll;
const groupOf = (line) => line.groupId || LEGACY_GROUP;
const inDrawing = (line, groupId) => isGroupLine(line) && groupOf(line) === groupId;

// The canvas draws nothing for a line with a single point, but attached strokes
// are painted differently and do show one as a dot.
const leavesMark = (line) => !!line.attachedTo || line.points.length >= 4;
const isInk = (line) => !line.eraser && leavesMark(line);

/** Drawings in the order they were started: { groupId, zIndex, lines }. */
export const groupDrawings = (lines) => {
  const groups = new Map();
  for (const line of lines) {
    if (!isGroupLine(line)) continue;
    const groupId = groupOf(line);
    if (!groups.has(groupId)) groups.set(groupId, { groupId, zIndex: line.zIndex ?? 0, lines: [] });
    groups.get(groupId).lines.push(line);
  }
  return [...groups.values()];
};

const pointBounds = ({ points, size }) => {
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  for (let i = 0; i + 1 < points.length; i += 2) {
    x1 = Math.min(x1, points[i]);
    x2 = Math.max(x2, points[i]);
    y1 = Math.min(y1, points[i + 1]);
    y2 = Math.max(y2, points[i + 1]);
  }
  const half = (size || 1) / 2;
  return { x1: x1 - half, y1: y1 - half, x2: x2 + half, y2: y2 + half };
};

/** The box around a drawing's lines, or null if none of them show. */
export const inkBounds = (lines) => {
  const boxes = lines.filter(isInk).map(pointBounds);
  if (!boxes.length) return null;
  const x = Math.min(...boxes.map((b) => b.x1));
  const y = Math.min(...boxes.map((b) => b.y1));
  return {
    x,
    y,
    width: Math.max(...boxes.map((b) => b.x2)) - x,
    height: Math.max(...boxes.map((b) => b.y2)) - y,
  };
};

const mapDrawing = (lines, groupId, change) => lines.map((line) => (inDrawing(line, groupId) ? change(line) : line));

/** How much a transform thickens lines: the larger of its two stretches. */
export const lineStretch = ([a, b, c, d]) => Math.max(Math.hypot(a, b), Math.hypot(c, d));

/**
 * Moves, resizes, and turns a drawing. matrix is [a, b, c, d, e, f], as in canvas.
 * Stretching reshapes the drawing, but each line stays even along its length.
 */
export const transformDrawing = (lines, groupId, matrix) => {
  const [a, b, c, d, e, f] = matrix;
  const thicken = lineStretch(matrix);
  return mapDrawing(lines, groupId, (line) => {
    const points = new Array(line.points.length);
    for (let i = 0; i + 1 < points.length; i += 2) {
      const x = line.points[i];
      const y = line.points[i + 1];
      points[i] = a * x + c * y + e;
      points[i + 1] = b * x + d * y + f;
    }
    return { ...line, points, size: line.size * thicken };
  });
};

/** Mirrors a drawing left to right, in place. */
export const flipDrawing = (lines, groupId) => {
  const box = inkBounds(lines.filter((line) => inDrawing(line, groupId)));
  return box ? transformDrawing(lines, groupId, [-1, 0, 0, 1, 2 * box.x + box.width, 0]) : lines;
};

/** Adds a copy of a drawing, moved over so it can be told apart. */
export const duplicateDrawing = (lines, groupId, newGroupId, offset = 20) => {
  const copy = lines
    .filter((line) => inDrawing(line, groupId))
    .map((line, i) => ({ ...line, groupId: newGroupId, strokeId: `${newGroupId}-${i}`, locked: false }));
  return [...lines, ...transformDrawing(copy, newGroupId, [1, 0, 0, 1, offset, offset])];
};

/** Keeps a drawing in place, or lets it move again. */
export const lockDrawing = (lines, groupId, locked) => mapDrawing(lines, groupId, (line) => ({ ...line, locked }));
// An eraser stroke added later isn't marked, so any marked line counts.
export const isDrawingLocked = (drawing) => !!drawing?.lines.some((line) => line.locked);

export const removeDrawing = (lines, groupId) => lines.filter((line) => !inDrawing(line, groupId));

/** Colors are compared without their case or transparency. */
export const plainColor = (color) => (color || '').slice(0, 7).toLowerCase();

/** The colors in a drawing's lines, in the order they were first used. */
export const drawingColors = (drawingLines) => [...new Set(drawingLines.filter(isInk).map((line) => plainColor(line.color)))];

export const recolorDrawing = (lines, groupId, from, to) =>
  mapDrawing(lines, groupId, (line) => (!line.eraser && plainColor(line.color) === plainColor(from) ? { ...line, color: to } : line));

// ---- Erasing ----

const pointToSegment = (px, py, x1, y1, x2, y2) => {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lengthSq = dx * dx + dy * dy;
  const t = lengthSq ? Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lengthSq)) : 0;
  return Math.hypot(px - x1 - t * dx, py - y1 - t * dy);
};

const segmentsCross = (ax, ay, bx, by, cx, cy, dx, dy) => {
  const side = (px, py, qx, qy, rx, ry) => (qx - px) * (ry - py) - (qy - py) * (rx - px);
  return side(ax, ay, bx, by, cx, cy) * side(ax, ay, bx, by, dx, dy) < 0
    && side(cx, cy, dx, dy, ax, ay) * side(cx, cy, dx, dy, bx, by) < 0;
};

const segmentsOf = (points) => {
  if (points.length === 2) return [[points[0], points[1], points[0], points[1]]];
  const segments = [];
  for (let i = 0; i + 3 < points.length; i += 2) segments.push([points[i], points[i + 1], points[i + 2], points[i + 3]]);
  return segments;
};

const linesTouch = (one, other) => {
  const a = pointBounds(one);
  const b = pointBounds(other);
  if (a.x1 > b.x2 || b.x1 > a.x2 || a.y1 > b.y2 || b.y1 > a.y2) return false;
  const reach = ((one.size || 1) + (other.size || 1)) / 2;
  const others = segmentsOf(other.points);
  return segmentsOf(one.points).some(([ax, ay, bx, by]) => others.some(([cx, cy, dx, dy]) => {
    if (Math.min(ax, bx) - reach > Math.max(cx, dx) || Math.min(cx, dx) - reach > Math.max(ax, bx)
      || Math.min(ay, by) - reach > Math.max(cy, dy) || Math.min(cy, dy) - reach > Math.max(ay, by)) return false;
    return segmentsCross(ax, ay, bx, by, cx, cy, dx, dy)
      || Math.min(
        pointToSegment(ax, ay, cx, cy, dx, dy), pointToSegment(bx, by, cx, cy, dx, dy),
        pointToSegment(cx, cy, ax, ay, bx, by), pointToSegment(dx, dy, ax, ay, bx, by),
      ) < reach;
  }));
};

const sameOwner = (one, other) => (one.attachedTo || other.attachedTo
  ? one.attachedTo === other.attachedTo
  : groupOf(one) === groupOf(other));

/** Drops the eraser lines `check` picks if they don't touch anything drawn before them. */
export const dropMissedErasers = (lines, check) => lines.filter((line, i) => {
  if (!line.eraser || !check(line)) return true;
  if (!leavesMark(line)) return false;
  for (let k = 0; k < i; k++) {
    if (isInk(lines[k]) && sameOwner(line, lines[k]) && linesTouch(line, lines[k])) return true;
  }
  return false;
});

/** An eraser stroke's copy for each drawing that exists so far. */
export const eraserCopies = (stroke, lines) => groupDrawings(lines)
  .filter((drawing) => drawing.lines.some((line) => !line.eraser))
  .map(({ groupId, zIndex }) => ({ ...stroke, eraser: true, groupId, zIndex }));

/** Older designs have one eraser stroke that cuts every drawing made before it. */
export const splitEraserStrokes = (lines) => {
  if (!lines.some((line) => line.eraseAll)) return lines;
  const split = [];
  const copies = new Set();
  for (const line of lines) {
    if (!line.eraseAll) {
      split.push(line);
      continue;
    }
    const { eraseAll: _, ...stroke } = line;
    for (const copy of eraserCopies(stroke, split)) {
      copies.add(copy);
      split.push(copy);
    }
  }
  return dropMissedErasers(split, (line) => copies.has(line));
};

// ---- Saved designs ----

const convertStep = (step) => {
  const placedObjects = step.placedObjects ?? [];
  const drawings = groupDrawings(step.lines ?? []);
  // Drawings used to show in front of the body even with a negative zIndex. With
  // equal zIndexes, they showed in front of parts.
  const front = [
    ...placedObjects.filter((o) => (o.zIndex || 0) >= 0).map((o) => ({ id: o.id, z: o.zIndex || 0 })),
    ...drawings.map((d) => ({ id: d.groupId, z: d.zIndex })),
  ].sort((a, b) => a.z - b.z);
  const behind = placedObjects.filter((o) => (o.zIndex || 0) < 0).sort((a, b) => a.zIndex - b.zIndex);
  const lines = splitEraserStrokes((step.lines ?? []).map((line) => (
    isGroupLine(line) && !line.groupId ? { ...line, groupId: LEGACY_GROUP } : line
  )));
  return { ...step, ...restack([...behind.map((o) => o.id), BODY, ...front.map((item) => item.id)], placedObjects, lines) };
};

// Parts used to stretch their outlines. Older ones keep the look they were saved
// with until someone resizes them. Resizing a flipped part also used to save
// negative scales, so its flip was the two combined.
const addArtScale = (step) => ({
  ...step,
  placedObjects: (step.placedObjects ?? []).map((object) => {
    const scaleX = Math.abs(object.scaleX || 1);
    const flipped = !!object.flipped !== (object.scaleX < 0);
    return { ...object, scaleX, flipped, artScale: object.artScale ?? { x: scaleX, y: Math.abs(object.scaleY || 1) } };
  }),
});

/** Brings a saved design, with its undo and redo steps, up to the current format. */
export const convertDesign = (design) => {
  const version = design.version ?? 1;
  if (version >= DESIGN_VERSION) return design;
  const convert = (step) => addArtScale(version < 2 ? convertStep(step) : step);
  return {
    ...convert(design),
    version: DESIGN_VERSION,
    history: (design.history ?? []).map(convert),
    redoHistory: (design.redoHistory ?? []).map(convert),
  };
};
