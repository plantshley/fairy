// Settings for the customs form (/customs). The dropdown values and limits are
// checked again in apps-script/Code.gs, so change both files together.
import { getAssetPath } from './utils/assetPath';

// Public by design: the script validates everything it receives.
export const CUSTOMS_ENDPOINT =
  import.meta.env.VITE_CUSTOMS_ENDPOINT ||
  'https://script.google.com/macros/s/AKfycbzRt7NDWis2oihYdRGRN4oND3wwPToyhNbM3R_F-eShmeZyOePnYVjnNVBnfAko0gik/exec';

// Shown only when sending fails.
export const JOTFORM_URL = 'https://form.jotform.com/232175428265155';

export const MAX_CREATURES = 5;
export const MAX_PHOTOS = 12; // Across all creatures in a request
export const MAX_TOTAL_BYTES = 15 * 1024 * 1024;
export const IMAGE_MAX_EDGE = 1600;

const examples = (slug) => [1, 2, 3].map((n) => getAssetPath(`/customs/${slug}-${n}.webp`));
const drawing = (slug) => getAssetPath(`/customs/body-${slug}.webp`);

// builderIds: matching body ids from the Build page (see bodyTypes in BuildYourOwnV2.jsx).
// drawing: a small, cropped copy of that body's SVG. Kirapillar isn't on the Build
// page, so its drawing is three Kirarin bodies.
export const BODY_SHAPES = [
  { value: 'Impy Friend', builderIds: ['imp'], drawing: drawing('impy'), examples: examples('impy') },
  { value: 'Lovely Friend', builderIds: ['lovely'], drawing: drawing('lovely'), examples: examples('lovely') },
  { value: 'Harpy Friend', builderIds: ['harpy'], drawing: drawing('harpy'), examples: examples('harpy') },
  { value: 'Griffon Friend', builderIds: ['griffon'], drawing: drawing('griffon'), examples: examples('griffon') },
  { value: 'Tenshi Friend (pointy)', builderIds: ['tenshi-point'], drawing: drawing('tenshi-pointy'), examples: examples('tenshi') },
  { value: 'Tenshi Friend (round)', builderIds: ['tenshi-round'], drawing: drawing('tenshi-round'), examples: examples('tenshi-round') },
  { value: 'Kirarin Friend', builderIds: ['kirarin'], drawing: drawing('kirarin'), examples: examples('kirarin') },
  { value: 'Sylph Friend', builderIds: ['sylph'], drawing: drawing('sylph'), examples: examples('sylph') },
  { value: 'Toodie Frootie Friend', builderIds: ['frootie'], drawing: drawing('toodie'), examples: examples('toodie') },
  { value: 'Kirapillar Friend', builderIds: [], drawing: drawing('kirapillar'), examples: examples('kirapillar') },
  { value: 'Other', builderIds: [], examples: [] },
];

export const SIZES = ['Small', 'Small with Keychain', 'Medium', 'Large', 'Any size'];
export const PAYMENT_METHODS = ['PayPal', 'Venmo', 'Ko-Fi Shop Listing'];

export const MAX_SWATCHES = 8;
export const COLOR_SWATCHES = [
  { name: 'blush pink', hex: '#ffc4e1' },
  { name: 'hot pink', hex: '#ff5aaf' },
  { name: 'cherry red', hex: '#e0304e' },
  { name: 'burgundy', hex: '#8a2342' },
  { name: 'coral', hex: '#ff8a75' },
  { name: 'peach', hex: '#ffcba8' },
  { name: 'orange', hex: '#ff9f45' },
  { name: 'butter yellow', hex: '#fff0a3' },
  { name: 'sunny yellow', hex: '#ffd93b' },
  { name: 'lime green', hex: '#b9e36b' },
  { name: 'mint', hex: '#b8ead0' },
  { name: 'sage', hex: '#a9bf95' },
  { name: 'forest green', hex: '#4f7f52' },
  { name: 'teal', hex: '#4fb3b8' },
  { name: 'aqua', hex: '#86e5e0' },
  { name: 'sky blue', hex: '#b5d9ff' },
  { name: 'periwinkle', hex: '#9fa8f5' },
  { name: 'royal blue', hex: '#4a69d9' },
  { name: 'navy', hex: '#2b3a75' },
  { name: 'lilac', hex: '#d4b8f5' },
  { name: 'purple', hex: '#9656d8' },
  { name: 'plum', hex: '#6b2f7a' },
  { name: 'cream', hex: '#fff6e0' },
  { name: 'white', hex: '#ffffff' },
  { name: 'gray', hex: '#b4b0ba' },
  { name: 'tan', hex: '#d9b48f' },
  { name: 'brown', hex: '#8a5a3c' },
  { name: 'black', hex: '#26232b' },
];

export const bodyShapeForBuilderId = (id) =>
  BODY_SHAPES.find((shape) => shape.builderIds.includes(id))?.value ?? '';
