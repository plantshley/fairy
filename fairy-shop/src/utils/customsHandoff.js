// Pictures and send state for the customs form. Held in memory so they survive
// going to the Build page and back, or switching to a theme with a different
// page layout, and copied to IndexedDB so they survive a refresh.
import { readImages, writeImages } from './customsImageStore';

// The Build page's saved design (see persistDesign in BuildYourOwnV2.jsx).
const BUILDER_KEY = 'fairyBuilderState';
const TARGET_KEY = 'fairy-customs-target';
const SUBMISSION_KEY = 'fairy-customs-submission';

// { id, creatureId, kind: 'photo' | 'design', name, blob, url, builderState }
// builderState is on designs only: what the Build page needs to reopen them.
let images = [];
let addingTo = null; // ID of the creature getting pictures, while they shrink
let incoming = null; // A creature sent from the Build page that no one has placed yet.
let activeSend = null;
let restoring = null;
let restored = false;

// For useSyncExternalStore: the form can close and reopen while pictures are
// still being added or sent, and the new one has to see them.
const listeners = new Set();
const notify = () => listeners.forEach((listener) => listener());
export const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const getAddingTo = () => addingTo;
export const setAddingTo = (creatureId) => {
  addingTo = creatureId;
  notify();
};

const withUrl = (image) => ({ ...image, url: URL.createObjectURL(image.blob) });

/** Resolves to whether the pictures were stored. */
export const saveImagesNow = () =>
  writeImages('images', images.length ? images.map((image) => ({ ...image, url: '' })) : null);

export const getImages = () => images;

export const storeImages = (next) => {
  images.filter((image) => !next.includes(image)).forEach((image) => URL.revokeObjectURL(image.url));
  images = next;
  saveImagesNow();
  notify();
};

/** Puts back pictures that were removed, whose URLs no longer work. */
export const reviveImages = (removed) => storeImages(removed.map(withUrl));

export const imagesRestored = () => restored;

/** Loads pictures saved before a refresh. Runs once per page load. */
export const restoreImages = () => {
  restoring ??= (async () => {
    try {
      const saved = await readImages('images');
      if (saved) images = saved.map(withUrl);
    } catch {
      // Storage is blocked. The form asks for the pictures again.
    }
    restored = true;
    notify();
  })();
  return restoring;
};

// ---- Build page ----

export const setPendingDesign = (design) => {
  incoming = design;
};

/** Whether they opened the Build page from a creature's card on the form. */
export const cameFromForm = () => {
  try {
    return sessionStorage.getItem(TARGET_KEY) !== null;
  } catch {
    return false;
  }
};

/** The waiting creature, and the one it replaces if they came from its card. */
export const takePendingDesign = () => {
  const design = incoming;
  incoming = null;
  let targetId = null;
  try {
    targetId = sessionStorage.getItem(TARGET_KEY);
    sessionStorage.removeItem(TARGET_KEY);
  } catch {
    // Without a target, the form picks the first creature with no design.
  }
  return { design, targetId };
};

// Saves of the same design can differ in their time and undo steps.
const artOf = (text) => {
  const { selectedBody, placedObjects, lines, bodySizeMultiplier } = JSON.parse(text);
  return JSON.stringify([selectedBody, placedObjects, lines, bodySizeMultiplier]);
};
const sameDesign = (one, other) => {
  if (!one || !other) return false;
  try {
    return one === other || artOf(one) === artOf(other);
  } catch {
    return false;
  }
};

// The design saved on the Build page, and the one attached to this creature.
const designsFor = (creatureId) => {
  const current = localStorage.getItem(BUILDER_KEY);
  return {
    current,
    wanted: images.find((image) => image.kind === 'design' && image.creatureId === creatureId)?.builderState,
    // Safe to swap out: it can be reopened from the creature it's attached to.
    attached: images.some((image) => sameDesign(image.builderState, current)),
  };
};

/** Whether prepareBuilder would replace a saved design that isn't stored anywhere else. */
export const wouldReplaceDesign = (creatureId) => {
  try {
    const { current, wanted, attached } = designsFor(creatureId);
    return !!wanted && !!current && !sameDesign(current, wanted) && !attached;
  } catch {
    return false;
  }
};

/**
 * Call before opening the Build page from a creature's card. Loads that
 * creature's design, or a blank canvas if it has none.
 */
export const prepareBuilder = (creatureId) => {
  try {
    const { current, wanted, attached } = designsFor(creatureId);
    if (wanted && !sameDesign(current, wanted)) {
      localStorage.setItem(BUILDER_KEY, wanted);
    } else if (!wanted && attached) {
      localStorage.removeItem(BUILDER_KEY);
    }
    sessionStorage.setItem(TARGET_KEY, creatureId);
  } catch {
    // Storage is blocked, so the Build page opens blank.
  }
};

/** Reads back what the Build page just saved, to attach to the request. */
export const savedBuilderState = () => {
  try {
    return localStorage.getItem(BUILDER_KEY);
  } catch {
    return null;
  }
};

// ---- Sending ----

// The ID stays the same until the answers change, so the script can tell a
// retry from a new request. Stored, because someone may refresh before retrying.
let submissionId = null;

export const currentSubmissionId = (create) => {
  try {
    submissionId ??= localStorage.getItem(SUBMISSION_KEY);
    submissionId ??= create();
    localStorage.setItem(SUBMISSION_KEY, submissionId);
  } catch {
    submissionId ??= create();
  }
  return submissionId;
};

export const resetSubmissionId = () => {
  submissionId = null;
  try {
    localStorage.removeItem(SUBMISSION_KEY);
  } catch {
    // It was never stored.
  }
};

/** The send in progress, or null. It carries on if the form is closed. */
export const getActiveSend = () => activeSend;
export const startSend = (work) => {
  activeSend = work().finally(() => {
    activeSend = null;
  });
  return activeSend;
};
