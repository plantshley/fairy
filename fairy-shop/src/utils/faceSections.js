// Dropdowns in the build page's face panel, on desktop and mobile. Each key is
// a list in `parts` (BuildYourOwnV2.jsx).
export const FACE_SECTIONS = [
  { key: 'eyes', title: 'Eyes' },
  { key: 'noses', title: 'Noses' },
  { key: 'mouths', title: 'Mouths' },
  { key: 'faceOther', title: 'Other' },
];

// They all start closed.
export const FACE_COLLAPSED = { eyes: true, noses: true, mouths: true, faceOther: true };
