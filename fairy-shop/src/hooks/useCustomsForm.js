// State, validation, draft saving, and sending for the customs form. Shared by
// the standard and pixel pages.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { BODY_SHAPES, IMAGE_MAX_EDGE, MAX_CREATURES, MAX_PHOTOS, MAX_TOTAL_BYTES } from '../customsConfig';
import { blobToBase64, createSubmissionId, sendSubmission } from '../utils/customsApi';
import {
  currentSubmissionId, getActiveSend, getAddingTo, getImages, imagesRestored, resetSubmissionId, restoreImages,
  reviveImages, saveImagesNow, setAddingTo, startSend, storeImages, subscribe, takePendingDesign,
} from '../utils/customsHandoff';
import { shrinkImage } from '../utils/shrinkImage';
import { describeColors } from '../utils/swatches';
import { trackEvent } from '../utils/analytics';

const DRAFT_KEY = 'fairy-customs-draft';

// Asked once per request.
const EMPTY = {
  name: '',
  contact: '',
  budget: '',
  payment: '',
  country: '',
  allergies: '',
  suggestions: '',
  wantsConfirmation: false,
  confirmEmail: '',
};

// Asked for each creature.
const EMPTY_CREATURE = {
  bodyShape: '',
  bodyOther: '',
  theme: '',
  colors: '',
  swatches: '',
  size: '',
  notes: '',
};

const newCreature = () => ({ ...EMPTY_CREATURE, id: createSubmissionId() });
const emptyForm = () => ({ ...EMPTY, creatures: [newCreature()] });

const EMAIL = /^[^\s@<>,;:"()]+@[^\s@<>,;:"()]+\.[^\s@<>,;:"()]{2,}$/;
export const isEmail = (value) => EMAIL.test(value.trim());

// "$1,040.50" becomes "1040.50" and "12,50" becomes "12.50".
const cleanBudget = (value) => value.replace(/[$\s]/g, '').replace(/,(\d{1,2})$/, '.$1').replace(/,/g, '');

export const fieldId = (key) => `customs-${key}`;
export const creatureKey = (creatureId, key) => `${creatureId}-${key}`;

// Added in page order, so the first error found is the first one on the page.
const validate = (values) => {
  const errors = {};
  const check = (ok, key, message) => {
    if (!ok) errors[key] = message;
  };
  check(values.name.trim(), 'name', 'Enter your name.');
  check(values.contact.trim(), 'contact', 'Enter your email or Instagram.');
  values.creatures.forEach((creature) => {
    const key = (name) => creatureKey(creature.id, name);
    check(creature.bodyShape, key('bodyShape'), 'Choose a base body shape.');
    check(creature.bodyShape !== 'Other' || creature.bodyOther.trim(), key('bodyOther'), 'Describe the body shape.');
    check(creature.size, key('size'), 'Choose a size.');
  });
  if (!values.budget.trim()) errors.budget = 'Enter your approximate budget.';
  else check(/^\d{1,6}(\.\d{1,2})?$/.test(cleanBudget(values.budget)), 'budget', 'Enter your budget as a number, like 40.');
  check(values.payment, 'payment', 'Choose a payment method.');
  check(values.country.trim(), 'country', 'Enter your country.');
  check(!values.wantsConfirmation || isEmail(values.confirmEmail), 'confirmEmail', 'Enter a valid email address.');
  return errors;
};

// Copies known answers only, so an old draft can't add or break fields.
const pickKnown = (empty, saved) => {
  const values = { ...empty };
  for (const key of Object.keys(empty)) {
    if (typeof saved?.[key] === typeof empty[key]) values[key] = saved[key];
  }
  return values;
};

const loadDraft = () => {
  try {
    const draft = JSON.parse(localStorage.getItem(DRAFT_KEY));
    if (!draft?.values) return null;
    const creatures = (Array.isArray(draft.values.creatures) ? draft.values.creatures : [])
      .slice(0, MAX_CREATURES)
      .filter((saved) => typeof saved?.id === 'string')
      .map((saved) => {
        const creature = { ...pickKnown(EMPTY_CREATURE, saved), id: saved.id };
        if (!BODY_SHAPES.some((shape) => shape.value === creature.bodyShape)) creature.bodyShape = '';
        return creature;
      });
    return {
      values: { ...pickKnown(EMPTY, draft.values), creatures: creatures.length ? creatures : [newCreature()] },
      hadImages: !!draft.hadImages,
    };
  } catch {
    return null;
  }
};

// False when the browser is blocking storage.
const saveDraft = (draft) => {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
};

const removeDraft = () => {
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch {
    // Nothing to clean up if storage is blocked.
  }
};

const designOf = (images, creatureId) => images.find((image) => image.kind === 'design' && image.creatureId === creatureId);

// Attaches a creature from the Build page: to the card they came from, or else
// the first one it fits, or else a new one. The message says so when it didn't
// go where they might expect.
const placeDesign = (values, images, design, targetId) => {
  const creatures = [...values.creatures];
  let message = '';
  let index = creatures.findIndex((creature) => creature.id === targetId);
  if (index === -1) {
    index = creatures.findIndex((creature) =>
      !designOf(images, creature.id) && (!creature.bodyShape || creature.bodyShape === design.bodyShape));
  }
  if (index === -1 && creatures.length < MAX_CREATURES) {
    index = creatures.push(newCreature()) - 1;
    message = `Your design was added as creature ${index + 1}.`;
  }
  if (index === -1) {
    index = creatures.length - 1;
    message = `You already have ${MAX_CREATURES} creatures, so your design was added to creature ${index + 1}.`;
  }

  const creature = creatures[index];
  if (design.bodyShape) creatures[index] = { ...creature, bodyShape: design.bodyShape };
  const replaced = designOf(images, creature.id);
  const image = {
    id: createSubmissionId(),
    creatureId: creature.id,
    kind: 'design',
    name: 'creature design',
    blob: design.blob,
    builderState: design.builderState,
    url: URL.createObjectURL(design.blob),
  };
  return {
    values: { ...values, creatures },
    images: [...images.filter((other) => other !== replaced), image],
    creatureId: creature.id,
    message,
  };
};

// siteTheme: ID of the theme they're using, which the confirmation email matches.
export const useCustomsForm = (siteTheme) => {
  const [initial] = useState(() => {
    const draft = loadDraft();
    return { values: draft?.values ?? emptyForm(), imagesLost: !!draft?.hadImages && !getImages().length };
  });

  const [values, setValues] = useState(initial.values);
  const [errors, setErrors] = useState({});
  const images = useSyncExternalStore(subscribe, getImages);
  const addingTo = useSyncExternalStore(subscribe, getAddingTo);
  const [photoError, setPhotoError] = useState(null); // { creatureId, text }
  // Pictures from before a refresh load a moment after the form does.
  const [restoring, setRestoring] = useState(() => !imagesRestored());
  // Pictures that were attached before a refresh but couldn't be brought back.
  const [imagesLost, setImagesLost] = useState(initial.imagesLost);
  const [status, setStatus] = useState(() => (getActiveSend() ? 'sending' : 'idle')); // 'idle' | 'sending' | 'sent' | 'failed'
  const [failure, setFailure] = useState('');
  // { text, at: 'count' | 'list' | 'end' | a creature's ID, error, undo: { values, images } }
  const [notice, setNotice] = useState(null);
  const [arrivedAt, setArrivedAt] = useState(null); // ID of the creature they were just designing on the Build page

  const latest = useRef(values);
  useEffect(() => {
    latest.current = values;
  }, [values]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // Coming from the Build page, start at the creature they were designing.
  useEffect(() => {
    if (!arrivedAt) return;
    const card = document.getElementById(fieldId(creatureKey(arrivedAt, 'card')));
    card?.focus({ preventScroll: true });
    card?.scrollIntoView({ block: 'start', behavior: 'instant' });
  }, [arrivedAt]);

  useEffect(() => {
    let mounted = true;
    const start = async () => {
      await restoreImages();
      // The form was closed and reopened while sending: pick up how it ended.
      const send = getActiveSend();
      const error = send && (await send.then(() => null, (err) => err));
      // Skipped on React's extra development mount, which would lose the design.
      if (!mounted) return;
      setRestoring(false);
      if (send && !error) {
        setStatus('sent');
        return;
      }
      if (error) {
        setFailure(error.message);
        setStatus('failed');
      }
      // Pictures whose creature is gone would count toward the limits unseen.
      const ids = latest.current.creatures.map((creature) => creature.id);
      if (!getAddingTo() && getImages().some((image) => !ids.includes(image.creatureId))) {
        storeImages(getImages().filter((image) => ids.includes(image.creatureId)));
      }
      const { design, targetId } = takePendingDesign();
      if (design) {
        resetSubmissionId();
        const before = { values: latest.current, images: getImages() };
        const placed = placeDesign(before.values, before.images, design, targetId);
        setValues(placed.values);
        storeImages(placed.images);
        if (placed.message) setNotice({ text: placed.message, at: placed.creatureId, undo: before });
        setArrivedAt(placed.creatureId);
      } else if (targetId) {
        setArrivedAt(targetId);
      }
      if (getImages().length) setImagesLost(false);
    };
    start();
    return () => {
      mounted = false;
    };
  }, []);

  const hadImages = images.length > 0 || imagesLost;
  useEffect(() => {
    // Not while sending: nothing can change, and it would undo the cleanup after a successful send.
    if (status === 'idle' || status === 'failed') saveDraft({ values, hadImages });
  }, [values, hadImages, status]);

  // Any change makes this a different request from one that failed to send.
  const changed = () => {
    resetSubmissionId();
    setNotice(null);
  };

  const clearErrors = (...keys) =>
    setErrors((prev) => Object.fromEntries(Object.entries(prev).filter(([key]) => !keys.includes(key))));

  const setValue = (key, value) => {
    changed();
    setValues((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'wantsConfirmation' && value && !prev.confirmEmail && isEmail(prev.contact)) {
        next.confirmEmail = prev.contact.trim();
      }
      return next;
    });
    // The email field disappears with its checkbox, so its error must too.
    clearErrors(key, ...(key === 'wantsConfirmation' ? ['confirmEmail'] : []));
  };

  const setCreatureValue = (id, key, value) => {
    changed();
    setValues((prev) => ({
      ...prev,
      creatures: prev.creatures.map((creature) => (creature.id === id ? { ...creature, [key]: value } : creature)),
    }));
    clearErrors(creatureKey(id, key), ...(key === 'bodyShape' ? [creatureKey(id, 'bodyOther')] : []));
  };

  // Pictures being added or loaded belong to a card, so cards can't go meanwhile.
  const picturesBusy = !!addingTo || restoring;

  const addCreature = () => {
    if (values.creatures.length >= MAX_CREATURES) return;
    changed();
    setValues((prev) => ({ ...prev, creatures: [...prev.creatures, newCreature()] }));
  };

  // at: where the "undo" message shows, next to the button they used.
  const removeCreature = (id, at) => {
    if (values.creatures.length < 2 || picturesBusy) return;
    const creature = values.creatures.find((c) => c.id === id);
    const filled = Object.keys(EMPTY_CREATURE).some((key) => creature[key]) || images.some((image) => image.creatureId === id);
    changed();
    if (filled) setNotice({ text: 'The creature was removed.', at, undo: { values, images } });
    setValues({ ...values, creatures: values.creatures.filter((c) => c.id !== id) });
    storeImages(getImages().filter((image) => image.creatureId !== id));
    clearErrors(...Object.keys(EMPTY_CREATURE).map((key) => creatureKey(id, key)));
  };

  const addPhotos = async (creatureId, fileList) => {
    const files = Array.from(fileList);
    if (!files.length || picturesBusy) return;
    changed();
    setImagesLost(false);
    setAddingTo(creatureId);

    const problems = [];
    const room = MAX_PHOTOS - images.filter((image) => image.kind === 'photo').length;
    if (files.length > room) problems.push(`You can add up to ${MAX_PHOTOS} pictures.`);

    const added = [];
    let total = images.reduce((sum, image) => sum + image.blob.size, 0);
    // One at a time: decoding several phone photos at once can crash mobile tabs.
    for (const file of files.slice(0, room)) {
      try {
        const blob = await shrinkImage(file, IMAGE_MAX_EDGE);
        if (total + blob.size > MAX_TOTAL_BYTES) {
          problems.push(`${file.name} would make the request too large to send.`);
          continue;
        }
        total += blob.size;
        added.push({ id: createSubmissionId(), creatureId, kind: 'photo', name: file.name, blob, url: URL.createObjectURL(blob) });
      } catch {
        problems.push(`${file.name} couldn’t be opened. Try a JPG or PNG.`);
      }
    }
    // Through the store, so pictures still arrive if the form was closed meanwhile.
    storeImages([...getImages(), ...added]);
    setPhotoError(problems.length ? { creatureId, text: problems.join(' ') } : null);
    setAddingTo(null);
  };

  const removeImage = (id) => {
    changed();
    storeImages(getImages().filter((image) => image.id !== id));
    setPhotoError(null);
  };

  // Everything is already saved as people type. This confirms it, or says when it can't be.
  const saveForLater = async () => {
    const saved = saveDraft({ values, hadImages }) && (await saveImagesNow());
    setNotice((prev) => ({
      at: 'end',
      error: !saved,
      text: saved
        ? 'Saved in this browser ♡ Your answers and pictures will be here when you come back.'
        : 'Your browser is blocking storage, so this form can’t be saved. Send it before you close the page.',
      undo: prev?.undo,
    }));
  };

  const clearForm = () => {
    if (picturesBusy) return;
    changed();
    setNotice({ text: 'The form was cleared.', at: 'end', undo: { values, images } });
    setValues(emptyForm());
    storeImages([]);
    setErrors({});
    setPhotoError(null);
    setImagesLost(false);
    setStatus('idle');
    setFailure('');
  };

  const undo = () => {
    const { values: oldValues, images: oldImages } = notice.undo;
    changed();
    setValues(oldValues);
    reviveImages(oldImages);
  };

  const submit = async (event) => {
    event.preventDefault();
    if (status === 'sending' || picturesBusy) return;

    const found = validate(values);
    setErrors(found);
    const [firstError] = Object.keys(found);
    if (firstError) {
      setStatus('idle');
      document.getElementById(fieldId(firstError))?.focus();
      return;
    }

    setNotice(null);
    setStatus('sending');
    setFailure('');
    const trap = event.target.elements.leave_blank?.value ?? '';
    try {
      await startSend(async () => {
        const { wantsConfirmation, confirmEmail, creatures, ...fields } = values;
        await sendSubmission({
          type: 'customs',
          submissionId: currentSubmissionId(createSubmissionId),
          trap,
          siteTheme,
          fields: { ...fields, budget: cleanBudget(values.budget) },
          confirmEmail: wantsConfirmation ? confirmEmail.trim() : '',
          creatures: await Promise.all(creatures.map(async ({ id, swatches, ...creature }) => {
            const design = designOf(images, id);
            const photos = images.filter((image) => image.kind === 'photo' && image.creatureId === id);
            return {
              ...creature,
              bodyOther: creature.bodyShape === 'Other' ? creature.bodyOther : '',
              colors: describeColors(creature.colors, swatches),
              design: design ? await blobToBase64(design.blob) : null,
              photos: await Promise.all(photos.map((photo) => blobToBase64(photo.blob))),
            };
          })),
        });
        // In here so it still happens if the form was closed while sending.
        storeImages([]);
        resetSubmissionId();
        removeDraft();
        trackEvent('customs_request_sent', {
          creature_count: creatures.length,
          photo_count: images.filter((image) => image.kind === 'photo').length,
          has_design: images.some((image) => image.kind === 'design'),
        });
      });
    } catch (error) {
      setFailure(error.message);
      setStatus('failed');
      return;
    }
    setStatus('sent');
    window.scrollTo(0, 0);
  };

  return {
    values, errors, setValue, setCreatureValue, addCreature, removeCreature,
    images, addPhotos, removeImage, photoError, picturesBusy, addingTo, restoring,
    imagesLost: imagesLost && !restoring,
    status, failure, submit, notice, undo, saveForLater, clearForm,
  };
};
