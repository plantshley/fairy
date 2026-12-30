// The body is always centered on the canvas and sized to fit it. Parts and
// drawings are stored in canvas pixels, so when the canvas changes size (a
// different window, or a design saved on another screen) they need the same
// change to stay in place on the body.
export const resizeDesign = (from, to) => {
  const scale = Math.min(to.width, to.height) / Math.min(from.width, from.height);
  const moveX = (x) => (x - from.width / 2) * scale + to.width / 2;
  const moveY = (y) => (y - from.height / 2) * scale + to.height / 2;

  const resizeObjects = (objects) => objects.map((object) => ({
    ...object,
    x: moveX(object.x),
    y: moveY(object.y),
    // Not width and height: strokes attached to a part are drawn inside its scale.
    scaleX: (object.scaleX || 1) * scale,
    scaleY: (object.scaleY || 1) * scale,
    ...(object.artScale && { artScale: { x: object.artScale.x * scale, y: object.artScale.y * scale } }),
  }));

  // Attached strokes are relative to their part, so they follow it already.
  const resizeLines = (lines) => lines.map((line) => (line.attachedTo ? line : {
    ...line,
    points: line.points.map((value, i) => (i % 2 ? moveY(value) : moveX(value))),
    size: line.size * scale,
  }));

  const resizeHistory = (steps) => steps.map((step) => ({
    ...step,
    placedObjects: resizeObjects(step.placedObjects ?? []),
    lines: resizeLines(step.lines ?? []),
  }));

  return { resizeObjects, resizeLines, resizeHistory };
};
