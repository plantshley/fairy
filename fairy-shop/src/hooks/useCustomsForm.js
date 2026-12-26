// State, validation, draft saving, and sending for the customs form. Shared by
// the standard and pixel pages.
import { useEffect, useState } from 'react';
import { BODY_SHAPES, IMAGE_MAX_EDGE, MAX_PHOTOS, MAX_TOTAL_BYTES } from '../customsConfig';
import { blobToBase64, createSubmissionId, sendSubmission } from '../utils/customsApi';
import {
  clearPendingDesign, currentSubmissionId, forgetDesignShape, getPendingDesign,
  getStoredPhotos, resetSubmissionId, storePhotos,
} from '../utils/customsHandoff';
import { shrinkImage } from '../utils/shrinkImage';
import { trackEvent } from '../utils/analytics';

const DRAFT_KEY = 'fairy-customs-draft';

const EMPTY = {
  name: '',
  contact: '',
  bodyShape: '',
  bodyOther: '',
  theme: '',
  colors: '',
  size: '',
  budget: '',
  payment: '',
  country: '',
  allergies: '',
  notes: '',
  suggestions: '',
  wantsConfirmation: false,
  confirmEmail: '',
};

// In page order, so the first error found is the first one on the page.
const REQUIRED = {
  name: 'Enter your name.',
  contact: 'Enter your email or Instagram.',
  bodyShape: 'Choose a base body shape.',
  theme: 'Enter a theme.',
  colors: 'Enter some colors.',
  size: 'Choose a size.',
  budget: 'Enter your approximate budget.',
  payment: 'Choose a payment method.',
  country: 'Enter your country.',
};
const FIELD_ORDER = ['name', 'contact', 'bodyShape', 'bodyOther', 'theme', 'colors', 'size', 'budget', 'payment', 'country', 'confirmEmail'];

const EMAIL = /^[^\s@<>,;:"()]+@[^\s@<>,;:"()]+\.[^\s@<>,;:"()]{2,}$/;
export const isEmail = (value) => EMAIL.test(value.trim());

// "$1,040.50" becomes "1040.50" and "12,50" becomes "12.50".
const cleanBudget = (value) => value.replace(/[$\s]/g, '').replace(/,(\d{1,2})$/, '.$1').replace(/,/g, '');

export const fieldId = (key) => `customs-${key}`;

const validate = (values) => {
  const errors = {};
  for (const [key, message] of Object.entries(REQUIRED)) {
    if (!values[key].trim()) errors[key] = message;
  }
  if (values.bodyShape === 'Other' && !values.bodyOther.trim()) errors.bodyOther = 'Describe the body shape.';
  if (!errors.budget && !/^\d{1,6}(\.\d{1,2})?$/.test(cleanBudget(values.budget))) {
    errors.budget = 'Enter your budget as a number, like 40.';
  }
  if (values.wantsConfirmation && !isEmail(values.confirmEmail)) {
    errors.confirmEmail = 'Enter a valid email address.';
  }
  return errors;
};

const loadDraft = () => {
  try {
    const draft = JSON.parse(localStorage.getItem(DRAFT_KEY));
    if (!draft?.values) return null;
    // Copy known keys only, so an old draft can't add or break fields.
    const values = { ...EMPTY };
    for (const key of Object.keys(EMPTY)) {
      if (typeof draft.values[key] === typeof EMPTY[key]) values[key] = draft.values[key];
    }
    if (!BODY_SHAPES.some((shape) => shape.value === values.bodyShape)) values.bodyShape = '';
    return { values, hadPhotos: !!draft.hadPhotos, hadDesign: !!draft.hadDesign };
  } catch {
    return null;
  }
};

export const useCustomsForm = () => {
  const [initial] = useState(() => {
    const draft = loadDraft();
    const design = getPendingDesign();
    const photos = getStoredPhotos();
    const values = draft?.values ?? EMPTY;
    return {
      values: design?.bodyShape ? { ...values, bodyShape: design.bodyShape } : values,
      design,
      photos,
      photosLost: !!draft?.hadPhotos && !photos.length,
      designLost: !!draft?.hadDesign && !design,
    };
  });

  const [values, setValues] = useState(initial.values);
  const [errors, setErrors] = useState({});
  const [design, setDesign] = useState(initial.design);
  const [photos, setPhotos] = useState(initial.photos);
  const [photoError, setPhotoError] = useState('');
  const [addingPhotos, setAddingPhotos] = useState(false);
  // Images that were attached before a page refresh and need adding again.
  const [photosLost, setPhotosLost] = useState(initial.photosLost);
  const [designLost] = useState(initial.designLost);
  const [status, setStatus] = useState('idle'); // 'idle' | 'sending' | 'sent' | 'failed'
  const [failure, setFailure] = useState('');

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    if (status === 'sent') return;
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({
        values,
        hadPhotos: photos.length > 0 || photosLost,
        hadDesign: !!design || designLost,
      }));
    } catch {
      // Storage full or blocked: the form still works without a draft.
    }
  }, [values, photos, photosLost, design, designLost, status]);

  const setValue = (key, value) => {
    resetSubmissionId();
    if (key === 'bodyShape') forgetDesignShape();
    setValues((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'wantsConfirmation' && value && !prev.confirmEmail && isEmail(prev.contact)) {
        next.confirmEmail = prev.contact.trim();
      }
      return next;
    });
    setErrors((prev) => {
      const next = { ...prev };
      delete next[key];
      // These fields disappear, so their errors must too.
      if (key === 'bodyShape') delete next.bodyOther;
      if (key === 'wantsConfirmation') delete next.confirmEmail;
      return next;
    });
  };

  const addPhotos = async (fileList) => {
    const files = Array.from(fileList);
    if (!files.length || addingPhotos) return;
    resetSubmissionId();
    setPhotosLost(false);
    setAddingPhotos(true);

    const problems = [];
    const room = MAX_PHOTOS - photos.length;
    if (files.length > room) problems.push(`You can add up to ${MAX_PHOTOS} photos.`);

    const added = [];
    let total = [design, ...photos].reduce((sum, image) => sum + (image?.blob.size ?? 0), 0);
    // One at a time: decoding several phone photos at once can crash mobile tabs.
    for (const file of files.slice(0, room)) {
      try {
        const blob = await shrinkImage(file, IMAGE_MAX_EDGE);
        if (total + blob.size > MAX_TOTAL_BYTES) {
          problems.push(`${file.name} would make the request too large to send.`);
          continue;
        }
        total += blob.size;
        added.push({ id: createSubmissionId(), name: file.name, blob, url: URL.createObjectURL(blob) });
      } catch {
        problems.push(`${file.name} couldn’t be opened. Try a JPG or PNG.`);
      }
    }
    // Through the store, so photos still arrive if the form was closed meanwhile.
    setPhotos(storePhotos([...getStoredPhotos(), ...added]));
    setPhotoError(problems.join(' '));
    setAddingPhotos(false);
  };

  const removePhoto = (id) => {
    resetSubmissionId();
    setPhotos(storePhotos(getStoredPhotos().filter((photo) => photo.id !== id)));
    setPhotoError('');
  };

  const removeDesign = () => {
    resetSubmissionId();
    clearPendingDesign(design);
    setDesign(null);
  };

  const submit = async (event) => {
    event.preventDefault();
    if (status === 'sending' || addingPhotos) return;

    const found = validate(values);
    setErrors(found);
    const firstError = FIELD_ORDER.find((key) => found[key]);
    if (firstError) {
      setStatus('idle');
      document.getElementById(fieldId(firstError))?.focus();
      return;
    }

    setStatus('sending');
    setFailure('');
    try {
      const { wantsConfirmation, confirmEmail, ...fields } = values;
      await sendSubmission({
        type: 'customs',
        submissionId: currentSubmissionId(createSubmissionId),
        trap: event.target.elements.leave_blank?.value ?? '',
        fields: {
          ...fields,
          bodyOther: values.bodyShape === 'Other' ? values.bodyOther : '',
          budget: cleanBudget(values.budget),
        },
        confirmEmail: wantsConfirmation ? confirmEmail.trim() : '',
        design: design ? await blobToBase64(design.blob) : null,
        photos: await Promise.all(photos.map((photo) => blobToBase64(photo.blob))),
      });
    } catch (error) {
      setFailure(error.message);
      setStatus('failed');
      return;
    }

    setStatus('sent');
    clearPendingDesign(design);
    storePhotos([]);
    resetSubmissionId();
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {
      // Nothing to clean up if storage is blocked.
    }
    window.scrollTo(0, 0);
    trackEvent('customs_request_sent', { body_shape: values.bodyShape, photo_count: photos.length, has_design: !!design });
  };

  return {
    values, errors, setValue,
    design, removeDesign,
    photos, addPhotos, removePhoto, photoError, addingPhotos, photosLost, designLost,
    status, failure, submit,
  };
};
