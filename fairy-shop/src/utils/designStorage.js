// The Build page's saved design, in localStorage. Browsers allow about 5 MB, and
// each undo step is a whole copy of the design, so steps are stored as lists of
// numbers that point to shared pieces:
//   0 and up: placedObjects, then lines, then pool.
const KEY = 'fairyBuilderState';
const STEP_BUDGET = 1_500_000; // Characters of undo and redo steps to keep.
const MAX_STEPS = 50;

// Pieces are replaced, never changed, so the text for each one is only made once.
const cache = new WeakMap();
const cachedJson = (item) => {
  if (!cache.has(item)) cache.set(item, JSON.stringify(item));
  return cache.get(item);
};
const listOf = (items) => `[${items.map(cachedJson).join()}]`;

/** The design as text. Undo steps that don't fit the budget are left out, oldest first. */
export const designToJson = ({ placedObjects, lines, history = [], redoHistory = [], ...rest }, budget = STEP_BUDGET) => {
  const numbers = new Map([...placedObjects, ...lines].map((item, i) => [cachedJson(item), i]));
  const first = placedObjects.length + lines.length;
  const pool = [];
  let room = budget;

  const packStep = (step) => {
    const added = [];
    const numberOf = (item) => {
      const json = cachedJson(item);
      if (!numbers.has(json)) {
        numbers.set(json, first + pool.length + added.length);
        added.push(json);
      }
      return numbers.get(json);
    };
    const packed = JSON.stringify({ ...step, placedObjects: (step.placedObjects ?? []).map(numberOf), lines: (step.lines ?? []).map(numberOf) });
    room -= added.reduce((total, json) => total + json.length, packed.length);
    if (room < 0) return null;
    pool.push(...added);
    return packed;
  };
  const packSteps = (steps) => {
    const packed = [];
    for (const step of steps.slice(-MAX_STEPS).reverse()) { // The newest matter the most.
      const text = room > 0 ? packStep(step) : null;
      if (!text) break;
      packed.unshift(text);
    }
    return `[${packed.join()}]`;
  };

  const steps = `"history":${packSteps(history)},"redoHistory":${packSteps(redoHistory)}`;
  return `{${JSON.stringify(rest).slice(1, -1)},"placedObjects":${listOf(placedObjects)},"lines":${listOf(lines)},${steps},"pool":[${pool.join()}]}`;
};

/** Reads designToJson's text, or a design saved before steps shared their pieces. */
export const designFromJson = (text) => {
  const { pool, ...design } = JSON.parse(text);
  if (!pool) return design;
  const pieces = [...design.placedObjects, ...design.lines, ...pool];
  const unpack = (steps) => steps.map((step) => ({
    ...step,
    placedObjects: step.placedObjects.map((i) => pieces[i]),
    lines: step.lines.map((i) => pieces[i]),
  }));
  return { ...design, history: unpack(design.history), redoHistory: unpack(design.redoHistory) };
};

/** Returns whether it was saved. If the browser is short on room, undo steps go first. */
export const storeDesign = (design) => {
  let budget = STEP_BUDGET;
  for (;;) {
    try {
      localStorage.setItem(KEY, designToJson(design, budget));
      return true;
    } catch (e) {
      if (budget === 0) {
        console.error('Failed to save the design:', e);
        return false;
      }
      budget = budget > 5000 ? budget / 2 : 0;
    }
  }
};

export const loadDesign = () => {
  const text = localStorage.getItem(KEY);
  return text && designFromJson(text);
};

export const forgetDesign = () => localStorage.removeItem(KEY);

/** Keeps a copy of a saved design that wouldn't open, so it can still be recovered. */
export const setAsideDesign = () => {
  try {
    const text = localStorage.getItem(KEY);
    if (text) localStorage.setItem(`${KEY}-unreadable`, text);
  } catch {
    // Storage is blocked or full.
  }
};
