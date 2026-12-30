// Finds the edges of a part's ink. steadyOutline.js explains what they're for.
// This runs in a worker, so it can't use the page.

const DARK = 100; // Same light and dark limit as the coloring code.
export const PAD = 8; // Empty pixels around the enlarged art.
const SPACING = 0.8; // Between the points on an edge, in art pixels.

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
    return point & 1 ? { x, y: y + t } : { x: x + t, y };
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

const percentile = (values, share) => values.sort((a, b) => a - b)[Math.floor((values.length - 1) * share)];

const between = (value, from, to) => {
  const t = Math.max(0, Math.min(1, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

// Softens the steps between pixels.
const blur = (field, w, h, sigma) => {
  const reach = Math.ceil(sigma * 3);
  const weights = Array.from({ length: reach * 2 + 1 }, (_, i) => Math.exp(-((i - reach) ** 2) / (2 * sigma * sigma)));
  const total = weights.reduce((sum, value) => sum + value, 0);
  const pass = (source, step, along, across, other) => {
    const result = new Float32Array(source.length);
    for (let a = 0; a < across; a++) {
      for (let b = 0; b < along; b++) {
        let sum = 0;
        for (let k = -reach; k <= reach; k++) {
          const at = Math.max(0, Math.min(along - 1, b + k));
          sum += source[a * other + at * step] * weights[k + reach];
        }
        result[a * other + b * step] = sum / total;
      }
    }
    return result;
  };
  return pass(pass(field, 1, w, h, w), w, h, w, 1);
};

// Points at even distances around a closed path.
const evenly = (path, spacing) => {
  const lengths = path.map((p, i) => {
    const q = path[(i + 1) % path.length];
    return Math.hypot(q.x - p.x, q.y - p.y);
  });
  const total = lengths.reduce((sum, value) => sum + value, 0);
  const count = Math.max(8, Math.round(total / spacing));
  const points = [];
  let i = 0;
  let passed = 0;
  for (let k = 0; k < count; k++) {
    const target = (total * k) / count;
    while (i < path.length - 1 && passed + lengths[i] < target) { passed += lengths[i]; i++; }
    const t = lengths[i] ? (target - passed) / lengths[i] : 0;
    const q = path[(i + 1) % path.length];
    points.push({ x: path[i].x + (q.x - path[i].x) * t, y: path[i].y + (q.y - path[i].y) * t });
  }
  return points;
};

// Averages each value with its neighbors around a closed path, but not across a corner.
const smoothValues = (values, rounds, corners = []) => {
  const count = values.length;
  let result = values;
  for (let round = 0; round < rounds; round++) {
    result = result.map((value, i) => {
      const [a, b] = [(i || count) - 1, (i + 1) % count];
      return ((corners[a] ? value : result[a]) + 2 * value + (corners[b] ? value : result[b])) / 4;
    });
  }
  return result;
};

// The smallest (or, with Math.max, largest) of the values within reach of each one,
// up to the corners on each side.
const extremes = (values, reach, pick, corners = []) => values.map((_, i) => {
  let found = values[i];
  for (const way of [1, values.length - 1]) {
    for (let k = 1, at = i; k <= reach && !corners[at]; k++) {
      at = (at + way) % values.length;
      if (!corners[at]) found = pick(found, values[at]);
    }
  }
  return found;
});

// Evens out a wobbly path. Every other round pushes back out, so small shapes
// don't shrink (Taubin smoothing).
const smoothPath = (path, rounds) => {
  let points = path;
  for (let round = 0; round < rounds * 2; round++) {
    const amount = round % 2 ? -0.53 : 0.5;
    points = points.map((p, i) => {
      const a = points.at(i - 1);
      const b = points[(i + 1) % points.length];
      return { x: p.x + amount * ((a.x + b.x) / 2 - p.x), y: p.y + amount * ((a.y + b.y) / 2 - p.y) };
    });
  }
  return points;
};

/** Traces a part's enlarged art. Returns null for a part with no fill or no lines. */
export const tracePixels = ({ data, w, h, zoom, crop }) => {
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
  const [area, areas] = areasOf(dark, w);

  // A round or short dark area with no fill inside, like a pupil or a seed, just resizes.
  const areaSize = new Float64Array(areas + 1);
  const areaDepth = new Float64Array(areas + 1);
  for (let i = 0; i < size; i++) {
    areaSize[area[i]]++;
    areaDepth[area[i]] = Math.max(areaDepth[area[i]], depth[i]);
  }
  const isLoose = (n) => areaSize[n] < 8 * Math.PI * areaDepth[n] ** 2;

  // How much ink is at each pixel, from 0 to 1. The edge at one half is where the
  // coloring code changes from fill to outline.
  const ink = new Float32Array(size);
  for (let i = 0; i < size; i++) ink[i] = (alpha(i) / 255) * Math.max(0, Math.min(1, (DARK + 60 - shade(i)) / 120));
  const paper = blur(ink, w, h, zoom * 0.55).map((value) => 1 - value);
  const depthAt = (x, y) => {
    const left = Math.max(0, Math.min(w - 2, Math.floor(x)));
    const top = Math.max(0, Math.min(h - 2, Math.floor(y)));
    const [fx, fy, i] = [x - left, y - top, top * w + left];
    return (depth[i] * (1 - fx) + depth[i + 1] * fx) * (1 - fy) + (depth[i + w] * (1 - fx) + depth[i + w + 1] * fx) * fy;
  };

  const step = SPACING * zoom;
  const edges = contours(paper, w, h, 0.5).map((raw) => {
    const points = smoothPath(evenly(raw, step), 24);
    const count = points.length;
    const inside = points.reduce((sum, p, i) => {
      const q = points[(i + 1) % count];
      return sum + p.x * q.y - q.x * p.y;
    }, 0) / 2;
    if (Math.abs(inside) < (zoom * 1.5) ** 2) return null; // A speck.
    // Which way is into the ink.
    const angles = [];
    points.forEach((p, i) => {
      const a = points.at(i - 1);
      const b = points[(i + 1) % count];
      angles.push(Math.atan2(b.y - a.y, b.x - a.x));
    });
    const normals = angles.map((angle) => ({ x: -Math.sin(angle), y: Math.cos(angle) }));
    const deeper = normals.reduce((sum, n, i) => (
      sum + depthAt(points[i].x + n.x * zoom, points[i].y + n.y * zoom) - depthAt(points[i].x - n.x * zoom, points[i].y - n.y * zoom)
    ), 0);
    if (deeper < 0) normals.forEach((n) => { n.x = -n.x; n.y = -n.y; });
    // Half the thickness of the ink here: the largest circle that touches this point.
    const reach = zoom * 30;
    const halves = points.map((p, i) => {
      let at = zoom * 0.5;
      while (at < reach && depthAt(p.x + normals[i].x * at, p.y + normals[i].y * at) > at * 0.93 - zoom * 0.35) at += 0.5;
      return (at * 1.93 - zoom * 0.35) / 2; // The center comes a little before that.
    });
    // A step into the ink from here is in the dark area this edge belongs to.
    const owner = points.map((p, i) => area[Math.round(p.y + normals[i].y * zoom) * w + Math.round(p.x + normals[i].x * zoom)]).find(Boolean);
    const facesFill = points.map((p, i) => {
      const at = Math.round(p.y - normals[i].y * zoom * 1.5) * w + Math.round(p.x - normals[i].x * zoom * 1.5);
      return !!light[at];
    });
    return { points, angles, normals, halves, facesFill, owner };
  }).filter(Boolean);
  edges.forEach((edge) => {
    edge.loose = !edge.owner || (isLoose(edge.owner) && edges.filter(({ owner }) => owner === edge.owner).length === 1);
  });
  const lined = edges.filter((edge) => !edge.loose);
  if (!lined.length) return null; // Nothing but specks and solid shapes.

  // The usual half line thickness, from the largest amount of line close to one size.
  const lineRadius = percentile(lined.flatMap((edge) => edge.halves), 0.35);
  const lineLimit = lineRadius * 1.25;

  const toPart = (p) => ({ x: (p.x - PAD + 0.5) / zoom - crop.w / 2, y: (p.y - PAD + 0.5) / zoom - crop.h / 2 });
  const shapes = edges.map(({ points, angles, normals, halves, facesFill, loose }) => {
    if (loose) return { loose, points: points.map((p) => ({ ...toPart(p), nx: 0, ny: 0, r: 0 })) };
    const count = points.length;
    const near = (i) => (i + count) % count;
    const turnBetween = (i, j) => Math.atan2(Math.sin(angles[j] - angles[i]), Math.cos(angles[j] - angles[i]));
    // Positive turns go toward the ink, like the tip of a line does.
    const inward = Math.sign(normals[0].x * -Math.sin(angles[0]) + normals[0].y * Math.cos(angles[0]));

    // Corners that point into the ink, like where a lash meets its eye.
    const wide = Math.min(Math.floor(count / 6), Math.round((zoom * 4.2) / step));
    const bendAt = (i, reach) => {
      let turn = 0;
      for (let k = -reach; k < reach; k++) turn -= turnBetween(near(i + k), near(i + k + 1)) * inward;
      return turn;
    };
    const bends = angles.map((_, i) => bendAt(i, wide));
    // A corner turns mostly in its middle. A small round shape turns evenly.
    const middle = Math.max(1, Math.round(wide / 2));
    const sharpness = bends.map((bend, i) => (bend < 0.45 ? 0 : between(bend, 0.45, 0.8) * between(bendAt(i, middle) / bend, 0.55, 0.72)));
    const corners = bends.map((bend, i) => {
      if (!sharpness[i]) return false;
      for (let k = -wide; k <= wide; k++) if (bends[near(i + k)] > bend || (bends[near(i + k)] === bend && k < 0)) return false;
      return true;
    });

    // Lines measure thicker where they meet, which isn't part of their shape.
    const joinReach = Math.min(Math.floor(count / 4), Math.round((lineRadius * 2.2) / step));
    const limited = halves.map((half) => Math.min(half, lineLimit));
    const lineRadii = smoothValues(extremes(extremes(limited, joinReach, Math.min), joinReach, Math.max), 24);
    // Solid areas keep their shape against the fill, so highlights don't grow. They
    // measure thinner next to a corner, so short dips in the thickness don't count.
    const solid = halves.map((half, i) => (facesFill[i] ? between(half, lineRadius * 1.7, lineRadius * 2.4) : 0));
    const wholeReach = Math.round(joinReach * 1.5);
    const solidNear = smoothValues(
      extremes(extremes(solid, wholeReach, Math.max, corners), wholeReach, Math.min, corners), Math.round((zoom * 3.5 / step) ** 2 * 2), corners,
    );
    const radii = lineRadii.map((radius, i) => Math.min(radius, limited[i]) * (1 - solidNear[i]));
    const evenRadii = smoothValues(radii, 6, corners);
    // The same without the limits, for parts whose solid areas thin along with their lines.
    const whole = halves.map((half) => Math.min(half, lineRadius * 3));
    const wholeRadii = smoothValues(extremes(extremes(whole, joinReach, Math.min), joinReach, Math.max), 24)
      .map((radius, i) => Math.min(radius, whole[i]));
    const evenWhole = smoothValues(wholeRadii, 6, corners);

    // Both sides of a corner move by their own amount, and the corner goes where they meet.
    const joins = points.map(() => null);
    corners.forEach((isCorner, i) => {
      if (!isCorner) return;
      const side = (at) => ({ x: -normals[at].x, y: -normals[at].y, r: radii[at] / zoom, whole: wholeRadii[at] / zoom });
      const sides = [side(near(i - wide)), side(near(i + wide))];
      // How much ink is behind the corner, so it never moves past the other side.
      // Lines that fork aren't quite straight ahead, so this looks to each side too.
      const toward = Math.atan2(-sides[0].y - sides[1].y, -sides[0].x - sides[1].x);
      const inkAt = (angle) => {
        let ink = zoom;
        while (ink < zoom * 30 && depthAt(points[i].x + Math.cos(angle) * ink, points[i].y + Math.sin(angle) * ink) > zoom * 0.25) ink += 0.5;
        return ink;
      };
      const ink = Math.max(...[-0.2, 0, 0.2].map((turn) => inkAt(toward + turn) * Math.cos(turn)));
      const room = { x: Math.cos(toward), y: Math.sin(toward), ink: ink / zoom, r: lineRadii[i] / zoom, whole: wholeRadii[i] / zoom };
      const reach = Math.min(Math.floor(count / 2) - 1, Math.round(wide * 1.8));
      for (let k = -reach; k <= reach; k++) {
        const amount = (1 - between(Math.abs(k), wide, reach)) * sharpness[i];
        const at = near(i + k);
        if (!joins[at] || joins[at].amount < amount) joins[at] = { amount, sides, room };
      }
    });

    // The end of a line stays where it is, so a lash doesn't get shorter.
    const span = Math.min(Math.floor(count / 2) - 2, Math.round((lineRadius * 1.9) / step));
    const turns = angles.map((_, i) => {
      let turn = 0;
      for (let k = -span; k < span; k++) turn += turnBetween(near(i + k), near(i + k + 1));
      return turn * inward;
    });
    const tips = points.map(() => null);
    turns.forEach((turn, i) => {
      if (turn < 2.4 || halves[i] > lineLimit * 1.3) return;
      for (let k = -span; k <= span; k++) if (turns[near(i + k)] > turn || (turns[near(i + k)] === turn && k < 0)) return;
      const reach = Math.min(Math.floor(count / 2) - 1, span * 3);
      for (let k = -reach; k <= reach; k++) {
        const amount = 1 - between(Math.abs(k), span, reach);
        const at = near(i + k);
        if (!tips[at] || tips[at].amount < amount) tips[at] = { amount, x: -normals[i].x, y: -normals[i].y, r: evenRadii[i] / zoom, whole: evenWhole[i] / zoom };
      }
    });
    return {
      loose,
      points: points.map((p, i) => ({ ...toPart(p), nx: -normals[i].x, ny: -normals[i].y, r: evenRadii[i] / zoom, whole: evenWhole[i] / zoom, join: joins[i], tip: tips[i] })),
    };
  });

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

  // How much room there is between lines, measured down the middle of the fill.
  const gaps = [];
  for (let i = w; i < size - w; i++) {
    const d = lightDepth[i];
    if (light[i] && d > zoom && d >= lightDepth[i - 1] && d >= lightDepth[i + 1] && d >= lightDepth[i - w] && d >= lightDepth[i + w]) gaps.push(d);
  }
  const gap = gaps.length ? (percentile(gaps, 0.2) * 2) / zoom : Infinity;

  return {
    width: crop.w, height: crop.h, w, h, zoom, fill, shapes, gap, lineRadius: lineRadius / zoom, lineLimit: lineLimit / zoom,
  };
};
