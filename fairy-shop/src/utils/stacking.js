// What's in front of what. An order is a list of IDs from the back to the front:
// part IDs, drawing groupIds, and BODY. It's stored as each item's zIndex, which
// is negative behind the body.
export const BODY = 'body';

/** Reads the order from the saved zIndexes. */
export const stackOrder = (placedObjects, drawings) => {
  const items = [
    ...placedObjects.map((o) => ({ id: o.id, z: o.zIndex || 0 })),
    ...drawings.map((d) => ({ id: d.groupId, z: d.zIndex })),
  ].sort((a, b) => a.z - b.z);
  return [
    ...items.filter((item) => item.z < 0).map((item) => item.id),
    BODY,
    ...items.filter((item) => item.z >= 0).map((item) => item.id),
  ];
};

/** Numbers every zIndex to match an order. */
export const restack = (order, placedObjects, lines) => {
  const body = order.indexOf(BODY);
  const zIndexes = new Map(order.map((id, i) => [id, i - body]));
  const number = (item, id) => {
    const zIndex = zIndexes.get(id);
    return zIndex === undefined || item.zIndex === zIndex ? item : { ...item, zIndex };
  };
  return {
    placedObjects: placedObjects.map((o) => number(o, o.id)),
    lines: lines.map((line) => (line.attachedTo ? line : number(line, line.groupId))),
  };
};

/** The zIndex that puts something new in front of everything. */
export const topZIndex = (placedObjects, drawings) =>
  Math.max(0, ...placedObjects.map((o) => o.zIndex || 0), ...drawings.map((d) => d.zIndex)) + 1;

const place = (order, id, index) => {
  const next = order.filter((other) => other !== id);
  next.splice(index, 0, id);
  return next;
};

/**
 * Moves an item in the order. Returns the same order if there's nowhere to go.
 * 'up' and 'down' go past the nearest item that it overlaps, so each press makes
 * a visible change. The body is one of those items. With nothing overlapping on
 * the way, 'down' goes behind the body and 'up' comes back in front of it.
 */
export const moveInStack = (order, id, direction, overlaps) => {
  const from = order.indexOf(id);
  if (from === -1 || id === BODY) return order;
  const last = order.length - 1;
  const body = order.indexOf(BODY);
  let to = from;
  if (direction === 'front') to = last;
  else if (direction === 'back') to = 0;
  else {
    const step = direction === 'up' ? 1 : -1;
    let past = from + step;
    while (past >= 0 && past <= last && !overlaps(id, order[past])) past += step;
    if (past >= 0 && past <= last) to = past;
    else if ((body - from) * step > 0) to = body;
  }
  return to === from ? order : place(order, id, to);
};
