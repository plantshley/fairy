// Images and send state for the customs form, held in memory so they survive
// leaving the form: going to the Build page and back, or switching to a theme
// with a different page layout. A page refresh drops everything here.

let design = null; // { blob, url, bodyShape }: a creature from the Build page
let photos = []; // { id, name, blob, url }: reference pictures
let submissionId = null;

export const getPendingDesign = () => design;

export const setPendingDesign = ({ blob, bodyShape }) => {
  clearPendingDesign();
  design = { blob, bodyShape, url: URL.createObjectURL(blob) };
  submissionId = null;
};

// Pass the design that was sent or removed, so a newer one is never cleared.
export const clearPendingDesign = (target = design) => {
  if (!design || target !== design) return;
  URL.revokeObjectURL(design.url);
  design = null;
};

// Called once someone picks a shape themselves, so coming back to the form
// doesn't switch it back to the creature's shape.
export const forgetDesignShape = () => {
  if (design) design.bodyShape = '';
};

export const getStoredPhotos = () => photos;

export const storePhotos = (next) => {
  photos.filter((photo) => !next.includes(photo)).forEach((photo) => URL.revokeObjectURL(photo.url));
  photos = next;
  return next;
};

// The ID stays the same until the answers change, so the script can tell a
// retry from a new request, even if the form was closed while sending.
export const currentSubmissionId = (create) => (submissionId ??= create());
export const resetSubmissionId = () => {
  submissionId = null;
};
