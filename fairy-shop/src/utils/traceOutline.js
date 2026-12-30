// Finds the lines in a part's art. steadyOutline.js explains what they're for.
// This runs in a worker, so it can't use the page.

const DARK = 100; // Same light and dark limit as the coloring code.
const THICKEST_LINE = 1.35; // Times the usual line thickness. The rest is solid.
const DEEP = 1.7; // Solid areas keep their exact shape against the fill where they're this thick.
const STUB = 3.2; // Longest stub at a corner, in half line thicknesses.
export const PAD = 4; // Empty pixels around the enlarged art.

// Eyes whose highlights sit in one solid area. The dark between them isn't line art.
const HIGHLIGHTS = new Set(['eyes_3', 'eyes_6', 'eyes_7', 'eyes_11', 'eyes_15', 'eyes_17']);

// Distance from each pixel to the closest one in the set, and which one that is.
const distancesTo = (inSet, w, h) => {
  const far = 1e12;
  const columns = new Float64Array(w * h);
  const rowOf = new Int32Array(w * h);
  for (let x = 0; x < w; x++) {
    let last = -1;
    for (let y = 0; y < h; y++) {
      if (inSet[y * w + x]) last = y;
      rowOf[y * w + x] = last;
    }
    last = -1;
    for (let y = h - 1; y >= 0; y--) {
      const i = y * w + x;
      if (inSet[i]) last = y;
      if (last >= 0 && (rowOf[i] < 0 || last - y < y - rowOf[i])) rowOf[i] = last;
      columns[i] = rowOf[i] < 0 ? far : (y - rowOf[i]) ** 2;
    }
  }
  const distance = new Float32Array(w * h);
  const closest = new Int32Array(w * h);
  const hull = new Int32Array(w);
  const from = new Float64Array(w + 1);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let k = 0;
    hull[0] = 0;
    from[0] = -Infinity;
    from[1] = Infinity;
    for (let x = 1; x < w; x++) {
      let start;
      do {
        const v = hull[k];
        start = (columns[row + x] + x * x - columns[row + v] - v * v) / (2 * (x - v));
      } while (start <= from[k] && --k >= 0);
      k++;
      hull[k] = x;
      from[k] = start;
      from[k + 1] = Infinity;
    }
    k = 0;
    for (let x = 0; x < w; x++) {
      while (from[k + 1] < x) k++;
      const v = hull[k];
      distance[row + x] = Math.sqrt((x - v) ** 2 + columns[row + v]);
      closest[row + x] = rowOf[row + v] * w + v;
    }
  }
  return { distance, closest };
};

// Numbers each separate area in a set, starting from 1.
const areasOf = (inSet, w) => {
  const area = new Int32Array(inSet.length);
  let count = 0;
  for (let i = 0; i < inSet.length; i++) {
    if (!inSet[i] || area[i]) continue;
    area[i] = ++count;
    const queue = [i];
    while (queue.length) {
      const at = queue.pop();
      for (const j of [at - w - 1, at - w, at - w + 1, at - 1, at + 1, at + w - 1, at + w, at + w + 1]) {
        if (inSet[j] && !area[j]) { area[j] = count; queue.push(j); }
      }
    }
  }
  return [area, count];
};

// Thins shapes to lines one pixel wide (Zhang-Suen).
const thin = (shape, w) => {
  const line = Uint8Array.from(shape);
  const pixels = [];
  line.forEach((on, i) => { if (on) pixels.push(i); });
  const canGo = (i, pass) => {
    const [a, b, c, d, e, f, g, h] = [line[i - w], line[i - w + 1], line[i + 1], line[i + w + 1], line[i + w], line[i + w - 1], line[i - 1], line[i - w - 1]];
    const count = a + b + c + d + e + f + g + h;
    if (count < 2 || count > 6) return false;
    const starts = (b & ~a) + (c & ~b) + (d & ~c) + (e & ~d) + (f & ~e) + (g & ~f) + (h & ~g) + (a & ~h);
    if (starts !== 1) return false;
    return pass === 0 ? !(a & c & e) && !(c & e & g) : !(a & c & g) && !(a & e & g);
  };
  const onEdge = (i) => !(line[i - w] && line[i + 1] && line[i + w] && line[i - 1] && line[i - w + 1] && line[i + w + 1] && line[i + w - 1] && line[i - w - 1]);
  let edge = pixels.filter(onEdge);
  const queued = new Uint8Array(line.length);
  while (edge.length) {
    const opened = [];
    for (const pass of [0, 1]) {
      const removed = edge.filter((i) => line[i] && canGo(i, pass));
      removed.forEach((i) => { line[i] = 0; });
      opened.push(...removed);
    }
    if (!opened.length) break;
    // Only pixels next to a removed one can change in the next round.
    const next = [];
    for (const i of opened) {
      for (const j of [i - w - 1, i - w, i - w + 1, i - 1, i + 1, i + w - 1, i + w, i + w + 1]) {
        if (line[j] && !queued[j]) { queued[j] = 1; next.push(j); }
      }
    }
    next.forEach((i) => { queued[i] = 0; });
    edge = next;
  }
  return line;
};

const neighborsOn = (line, w, i) => {
  const near = [i - w, i + 1, i + w, i - 1].filter((j) => line[j]);
  // A diagonal only counts when there's no way around by the sides.
  for (const [dy, dx] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) {
    if (line[i + dy * w + dx] && !line[i + dy * w] && !line[i + dx]) near.push(i + dy * w + dx);
  }
  return near;
};

// Splits thinned lines into chains of pixels that run between ends and crossings.
const chainsOf = (line, w) => {
  const pixels = [];
  line.forEach((on, i) => { if (on) pixels.push(i); });
  const near = new Map(pixels.map((i) => [i, neighborsOn(line, w, i)]));
  const used = new Set();
  const chains = [];
  const follow = (start, next) => {
    const chain = [start];
    let before = start;
    let at = next;
    for (;;) {
      used.add(`${before},${at}`).add(`${at},${before}`);
      chain.push(at);
      if (at === start || near.get(at).length !== 2) break;
      const onward = near.get(at).find((j) => j !== before);
      if (used.has(`${at},${onward}`)) break;
      [before, at] = [at, onward];
    }
    chains.push({ pixels: chain, ends: [near.get(start).length, near.get(at).length] });
  };
  const visit = (i) => near.get(i).forEach((j) => { if (!used.has(`${i},${j}`)) follow(i, j); });
  pixels.filter((i) => near.get(i).length !== 2).forEach((i) => {
    if (near.get(i).length) visit(i);
    else chains.push({ pixels: [i], ends: [0, 0] });
  });
  pixels.forEach(visit); // What's left are closed loops.
  return chains;
};

// Thinning leaves short whiskers where a line turns or ends. They add nothing.
const trimWhiskers = (line, w, depth) => {
  for (let round = 0; round < 4; round++) {
    let trimmed = false;
    for (const { pixels, ends } of chainsOf(line, w)) {
      if ((ends[0] === 1) === (ends[1] === 1)) continue;
      const path = ends[0] === 1 ? pixels : [...pixels].reverse();
      if ((ends[0] === 1 ? ends[1] : ends[0]) < 3) continue;
      const tip = path[0];
      const root = path.at(-1);
      const reach = Math.hypot((tip % w) - (root % w), Math.floor(tip / w) - Math.floor(root / w)) + depth[tip];
      if (reach > depth[root] * 1.25 + 1) continue;
      path.slice(0, -1).forEach((i) => { line[i] = 0; });
      trimmed = true;
    }
    if (!trimmed) return;
  }
};

// The edge of the area where the field is below a level, as closed paths.
const contours = (field, w, h, level) => {
  const next = new Map();
  const below = (i) => field[i] < level;
  // Points sit on the grid lines between two pixels, named by the first one.
  const across = (i) => i * 2;
  const down = (i) => i * 2 + 1;
  for (let y = 0; y < h - 1; y++) {
    for (let x = 0; x < w - 1; x++) {
      const i = y * w + x;
      const kind = below(i) | (below(i + 1) << 1) | (below(i + w + 1) << 2) | (below(i + w) << 3);
      if (kind === 0 || kind === 15) continue;
      const [top, right, bottom, left] = [across(i), down(i + 1), across(i + w), down(i)];
      const add = (a, b) => next.set(a, b);
      if (kind & 1 && !(kind & 8)) add(left, kind & 2 ? (kind & 4 ? bottom : right) : top);
      if (kind & 2 && !(kind & 1)) add(top, kind & 4 ? (kind & 8 ? left : bottom) : right);
      if (kind & 4 && !(kind & 2)) add(right, kind & 8 ? (kind & 1 ? top : left) : bottom);
      if (kind & 8 && !(kind & 4)) add(bottom, kind & 1 ? (kind & 2 ? right : top) : left);
    }
  }
  const place = (point) => {
    const i = point >> 1;
    const j = i + (point & 1 ? w : 1);
    const t = (level - field[i]) / (field[j] - field[i]);
    const x = i % w;
    const y = Math.floor(i / w);
    return point & 1 ? { x, y: y + t, r: 0 } : { x: x + t, y, r: 0 };
  };
  const paths = [];
  while (next.size) {
    const path = [];
    let point = next.keys().next().value;
    while (next.has(point)) {
      path.push(place(point));
      const after = next.get(point);
      next.delete(point);
      point = after;
    }
    if (path.length > 6) paths.push(path);
  }
  return paths;
};

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// Where lines meet, the traced middle bends toward the line that joins from the
// side. That bend would show as a kink on a big part, so lines that carry on
// through a crossing get a smooth curve there and the others end on it.
const smoothCrossings = (strokes) => {
  const crossings = new Map();
  strokes.forEach((stroke) => stroke.nodes.forEach((node, end) => {
    if (!crossings.has(node)) crossings.set(node, []);
    crossings.get(node).push({ stroke, end });
  }));
  for (const arms of crossings.values()) {
    if (arms.length < 3) continue;
    const reach = 2 * Math.max(...arms.map(({ stroke, end }) => stroke.points.at(end ? -1 : 0).r));
    // Each arm from the crossing outward: where it's clear of the others, and its direction there.
    const clear = arms.map(({ stroke, end }) => {
      const path = end ? [...stroke.points].reverse() : stroke.points;
      let length = 0;
      let at = 0;
      while (at < path.length - 1 && length < reach) { length += distance(path[at], path[at + 1]); at++; }
      if (at > path.length / 2) return null;
      let ahead = at;
      let more = 0;
      while (ahead < path.length - 1 && more < reach) { more += distance(path[ahead], path[ahead + 1]); ahead++; }
      if (more < reach / 2) return null;
      return { path, at, x: (path[ahead].x - path[at].x) / distance(path[ahead], path[at]), y: (path[ahead].y - path[at].y) / distance(path[ahead], path[at]) };
    });
    const isFree = ({ stroke }) => stroke.ends.includes(1);
    let best = null;
    clear.forEach((a, i) => clear.forEach((b, j) => {
      if (!a || !b || j <= i) return;
      const turn = a.x * b.x + a.y * b.y;
      // An outline carries on past a lash or a handle, even when they line up better.
      const free = [i, j].filter((k) => isFree(arms[k])).length;
      const score = turn + free;
      // The lash can pull the outline into a corner, so that counts as carrying on too.
      const limit = !free && arms.some((arm, k) => isFree(arm) && clear[k]) ? 0.2 : -0.6;
      if (turn < limit && (!best || score < best.score)) best = { i, j, score };
    }));
    if (!best) continue;
    const [a, b] = [clear[best.i], clear[best.j]];
    const [from, to] = [a.path[a.at], b.path[b.at]];
    const pull = distance(from, to);
    const curve = Array.from({ length: 13 }, (_, k) => {
      const t = k / 12;
      const [h1, h2, h3, h4] = [2 * t ** 3 - 3 * t ** 2 + 1, t ** 3 - 2 * t ** 2 + t, -2 * t ** 3 + 3 * t ** 2, t ** 3 - t ** 2];
      return {
        x: h1 * from.x - h2 * pull * a.x + h3 * to.x + h4 * pull * b.x,
        y: h1 * from.y - h2 * pull * a.y + h3 * to.y + h4 * pull * b.y,
        r: from.r + (to.r - from.r) * t,
      };
    });
    const middle = curve[6];
    const replace = ({ stroke, end }, path) => { stroke.points = end ? path.reverse() : path; };
    const [fromMiddle, toMiddle] = [curve.slice(0, 7).reverse(), curve.slice(6)];
    if (arms[best.i].stroke === arms[best.j].stroke) { // A loop that starts and ends here.
      replace(arms[best.i], [...fromMiddle, ...a.path.slice(a.at + 1, a.path.length - b.at - 1), ...toMiddle.reverse()]);
    } else {
      replace(arms[best.i], [...fromMiddle, ...a.path.slice(a.at + 1)]);
      replace(arms[best.j], [...toMiddle, ...b.path.slice(b.at + 1)]);
    }
    arms.forEach((arm, k) => {
      if (k === best.i || k === best.j) return;
      const path = arm.end ? [...arm.stroke.points].reverse() : arm.stroke.points;
      replace(arm, [{ ...middle }, ...path.filter((q, n) => n === path.length - 1 || distance(q, middle) > middle.r)]);
    });
  }
};

// Evens out the pixel steps. The ends of an open path stay put.
const smooth = (path, rounds, closed) => {
  let points = path;
  for (let round = 0; round < rounds; round++) {
    const last = points.length - 1;
    points = points.map((p, i) => {
      if (!closed && (i === 0 || i === last)) return p;
      const a = points[i === 0 ? last : i - 1];
      const b = points[i === last ? 0 : i + 1];
      return { x: (a.x + 2 * p.x + b.x) / 4, y: (a.y + 2 * p.y + b.y) / 4, r: (a.r + 2 * p.r + b.r) / 4 };
    });
  }
  return points;
};

// Drops points that sit on the straight line between their neighbors.
const simplify = (points, tolerance) => {
  if (points.length < 3) return points;
  const a = points[0];
  const b = points.at(-1);
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  let worst = 0;
  let at = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i];
    const t = length ? Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / length ** 2)) : 0;
    const off = Math.hypot(p.x - a.x - t * (b.x - a.x), p.y - a.y - t * (b.y - a.y)) + Math.abs(p.r - a.r - t * (b.r - a.r));
    if (off > worst) { worst = off; at = i; }
  }
  if (worst <= tolerance) return [a, b];
  return [...simplify(points.slice(0, at + 1), tolerance), ...simplify(points.slice(at), tolerance).slice(1)];
};

const percentile = (values, share) => values.sort((a, b) => a - b)[Math.floor((values.length - 1) * share)];

/** Traces a part's enlarged art. Returns null for a part with no fill or no lines. */
export const tracePixels = ({ data, w, h, zoom, crop, type }) => {
  const highlights = HIGHLIGHTS.has(type);
  const size = w * h;
  const shade = (i) => Math.max(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]);
  const alpha = (i) => data[i * 4 + 3];

  const dark = new Uint8Array(size);
  const light = new Uint8Array(size);
  let darkCount = 0;
  let lightCount = 0;
  for (let i = 0; i < size; i++) {
    if (alpha(i) <= 127) continue;
    if (shade(i) <= DARK) { dark[i] = 1; darkCount++; } else { light[i] = 1; lightCount++; }
  }
  if (!darkCount || lightCount < darkCount * 0.02) return null;

  // Some art has a faint pale fringe along the outside of its lines, not a fill.
  const [lightArea, lightAreas] = areasOf(light, w);
  const lightDepth = distancesTo(light.map((on) => 1 - on), w, h).distance;
  const widest = new Float32Array(lightAreas + 1);
  for (let i = 0; i < size; i++) if (light[i]) widest[lightArea[i]] = Math.max(widest[lightArea[i]], lightDepth[i]);
  for (let i = 0; i < size; i++) if (light[i] && widest[lightArea[i]] < zoom * 1.5) light[i] = 0;

  // Some fills have a faint spot next to a line. Thinner lines would uncover it.
  const open = dark.map((on, i) => (on || light[i] ? 0 : 1));
  const [openArea, openAreas] = areasOf(open, w);
  const openSize = new Float32Array(openAreas + 1);
  openArea.forEach((n) => { openSize[n]++; });
  for (let i = 0; i < size; i++) {
    if (open[i] && openSize[openArea[i]] < (zoom * 6) ** 2) { open[i] = 0; light[i] = 1; }
  }
  const toOpen = distancesTo(open, w, h).distance;

  const outside = distancesTo(dark.map((on) => 1 - on), w, h);
  const depth = outside.distance.map((d) => Math.max(0, d - 0.5));
  const line = thin(dark, w);
  trimWhiskers(line, w, depth);
  const chains = chainsOf(line, w);

  const [area, areas] = areasOf(dark, w);

  // The usual line thickness, from the largest amount of line close to one size.
  const radii = chains.flatMap(({ pixels }) => pixels.map((i) => depth[i]));
  if (!radii.length) return null; // Only specks, too small to thin to a line.
  const lineRadius = percentile(radii, 0.3);
  const lineLimit = lineRadius * THICKEST_LINE;

  // A dark area with next to no line in it, like a pupil or a seed, just resizes.
  const lineLength = new Float64Array(areas + 1);
  chains.forEach(({ pixels }) => pixels.forEach((i) => { if (depth[i] <= lineLimit) lineLength[area[i]]++; }));
  const isLoose = (n) => lineLength[n] < lineRadius * 9;

  const hasLoose = dark.some((on, i) => on && isLoose(area[i]));

  // Solid areas: too thick for a line, and not just the bulge where lines meet.
  const thick = dark.map((on, i) => (on && !isLoose(area[i]) && depth[i] > lineLimit ? 1 : 0));
  const [thickArea, thickAreas] = areasOf(thick, w);
  const thickest = new Float32Array(thickAreas + 1);
  const thickLength = new Float32Array(thickAreas + 1);
  for (let i = 0; i < size; i++) {
    thickest[thickArea[i]] = Math.max(thickest[thickArea[i]], depth[i]);
    if (line[i]) thickLength[thickArea[i]]++;
  }
  const thickEnd = new Uint8Array(thickAreas + 1); // Ends wider than a line, like a lash or a dot.
  chains.forEach(({ pixels, ends }) => {
    [pixels[0], pixels.at(-1)].forEach((i, end) => { if (ends[end] === 1 && depth[i] > lineRadius * 1.5) thickEnd[thickArea[i]] = 1; });
  });
  const isSolid = (i) => thick[i] && (thickEnd[thickArea[i]] || thickest[thickArea[i]] > lineRadius * 2.3 || thickLength[thickArea[i]] > lineRadius * 9);

  // Marks what resizes exactly: deep solid areas, and short pieces of dark inside
  // the fill that belong to them, like the bits between two highlights in an eye.
  const exact = new Uint8Array(size);
  const mark = (i, radius) => {
    const reach = Math.ceil(radius);
    for (let dy = -reach; dy <= reach; dy++) {
      for (let dx = -reach; dx <= reach; dx++) {
        const j = i + dy * w + dx;
        if (dx * dx + dy * dy <= radius * radius && j >= 0 && j < size) exact[j] = 1;
      }
    }
  };
  const belongsToSolid = ({ pixels }) => {
    if (!highlights && (pixels.length > lineRadius * 12 || !pixels.some(isSolid))) return false;
    if (highlights && pixels.length > lineRadius * 25) return false;
    return pixels.filter((i) => toOpen[i] > depth[i] + lineRadius).length > pixels.length * (highlights ? 0.6 : 0.99);
  };
  chains.forEach((chain) => {
    const whole = belongsToSolid(chain);
    chain.pixels.forEach((i) => { if (whole || (highlights ? depth[i] > lineRadius * 1.15 : isSolid(i) && depth[i] > lineRadius * DEEP)) mark(i, depth[i] + 1); });
  });

  const toPart = (p) => ({ x: (p.x - PAD + 0.5) / zoom - crop.w / 2, y: (p.y - PAD + 0.5) / zoom - crop.h / 2, r: p.r / zoom });
  const strokes = chains.filter((chain) => !isLoose(area[chain.pixels[0]]) && !belongsToSolid(chain)).map(({ pixels, ends }) => {
    const stub = ends.includes(1) && Math.max(...ends) > 2 && pixels.length < lineRadius * STUB
      && !isSolid(pixels[ends[0] === 1 ? 0 : pixels.length - 1]);
    const raw = pixels.map((i) => ({ x: i % w, y: Math.floor(i / w), r: stub ? depth[i] : Math.min(depth[i], lineLimit) }));
    return { points: smooth(raw, Math.round(zoom * 2)), nodes: [pixels[0], pixels.at(-1)], ends, stub };
  });
  smoothCrossings(strokes);
  const paths = strokes.map(({ points: traced, ends, stub }) => {
    const points = simplify(traced.map(toPart), 0.06);
    // A stub at a corner, like the tip of a star, stays the size of the line.
    if (stub) return { points: ends[0] === 1 ? points.reverse() : points, tips: [null, null], stub };
    // Which way an end points, so its tip stays where the art puts it.
    const tip = (end) => {
      if (ends[end] !== 1) return null;
      const outward = end ? points : [...points].reverse();
      const last = outward.at(-1);
      const back = outward.findLast((p) => distance(p, last) > last.r) ?? outward[0];
      const reach = distance(last, back);
      return reach ? { x: (last.x - back.x) / reach, y: (last.y - back.y) / reach } : null;
    };
    return { points, tips: [tip(0), tip(1)], stub };
  });

  const beyondLines = depth.map((d, i) => (isSolid(i) ? -d : -Math.min(dark[i] ? d : 0, lineLimit)));
  const shapes = contours(beyondLines, w, h, -lineLimit - 0.001).map((path) => simplify(smooth(path, Math.round(zoom * 2), true).map(toPart), 0.06));

  const toDark = distancesTo(dark, w, h);
  const mask = (alphaAt) => {
    const alphas = new Uint8ClampedArray(size);
    for (let i = 0; i < size; i++) alphas[i] = alphaAt(i);
    return alphas;
  };

  // The fill reaches the middle of the lines, so thinner lines never leave a gap.
  const fill = mask((i) => {
    if (dark[i]) return light[outside.closest[i]] ? 255 : 0;
    if (light[i]) return toOpen[i] > zoom * 2 ? 255 : alpha(i);
    // The soft edge of a fill with no line around it.
    return !lightArea[i] && [i - 1, i + 1, i - w, i + w, i - w - 1, i - w + 1, i + w - 1, i + w + 1].some((j) => light[j]) ? alpha(i) : 0;
  });
  const solid = exact.some((on) => on) || hasLoose ? mask((i) => {
    const near = toDark.closest[i];
    if (toDark.distance[i] >= 3 || !(isLoose(area[near]) || (exact[near] && light[outside.closest[near]]))) return 0;
    return alpha(i) * Math.max(0, Math.min(1, 0.5 + (DARK - shade(i)) / 120));
  }) : null;

  // How much room there is between lines, measured down the middle of the fill.
  const gaps = [];
  for (let i = w; i < size - w; i++) {
    const d = lightDepth[i];
    if (light[i] && d > zoom && d >= lightDepth[i - 1] && d >= lightDepth[i + 1] && d >= lightDepth[i - w] && d >= lightDepth[i + w]) gaps.push(d);
  }
  const gap = gaps.length ? (percentile(gaps, 0.2) * 2) / zoom : Infinity;

  return {
    width: crop.w, height: crop.h, w, h, zoom, fill, solid, paths, shapes, gap, lineRadius: lineRadius / zoom, lineLimit: lineLimit / zoom,
  };
};
