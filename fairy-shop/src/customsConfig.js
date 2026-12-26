// Settings for the customs form (/customs). The dropdown values and limits are
// checked again in apps-script/Code.gs, so change both files together.
import { getAssetPath } from './utils/assetPath';

// Public by design: the script validates everything it receives.
export const CUSTOMS_ENDPOINT =
  import.meta.env.VITE_CUSTOMS_ENDPOINT ||
  'https://script.google.com/macros/s/AKfycbxlskzq-ye4tHl7e-_ZZN_E3uPVlnd5sX8NMw8y4X0__mvas5U5--eTnfrRSa0WPHQ/exec';

// Shown only when sending fails.
export const JOTFORM_URL = 'https://form.jotform.com/232175428265155';

export const MAX_PHOTOS = 6;
export const MAX_TOTAL_BYTES = 15 * 1024 * 1024;
export const IMAGE_MAX_EDGE = 1600;

const examples = (slug) => [1, 2, 3].map((n) => getAssetPath(`/customs/${slug}-${n}.webp`));

// builderIds: matching body ids from the Build page (see bodyTypes in BuildYourOwnV2.jsx).
export const BODY_SHAPES = [
  { value: 'Impy Friend', builderIds: ['imp'], examples: examples('impy') },
  { value: 'Lovely Friend', builderIds: ['lovely'], examples: examples('lovely') },
  { value: 'Harpy Friend', builderIds: ['harpy'], examples: examples('harpy') },
  { value: 'Griffon Friend', builderIds: ['griffon'], examples: examples('griffon') },
  { value: 'Tenshi Friend', builderIds: ['tenshi-point', 'tenshi-round'], examples: examples('tenshi') },
  { value: 'Kirarin Friend', builderIds: ['kirarin'], examples: examples('kirarin') },
  { value: 'Sylph Friend', builderIds: ['sylph'], examples: examples('sylph') },
  { value: 'Toodie Frootie Friend', builderIds: ['frootie'], examples: examples('toodie') },
  { value: 'Kirapillar Friend', builderIds: [], examples: examples('kirapillar') },
  { value: 'Other', label: 'Other (please describe)', builderIds: [], examples: [] },
];

export const SIZES = ['Small', 'Small with Keychain', 'Medium', 'Large', 'Any size'];
export const PAYMENT_METHODS = ['PayPal', 'Venmo', 'Ko-Fi Shop Listing'];

export const bodyShapeForBuilderId = (id) =>
  BODY_SHAPES.find((shape) => shape.builderIds.includes(id))?.value ?? '';
