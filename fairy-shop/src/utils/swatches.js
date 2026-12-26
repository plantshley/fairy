// Picked swatches are kept as one string ("#ffc4e1,#d4b8f5") so they save with
// the rest of the form's text answers.
import { COLOR_SWATCHES, MAX_SWATCHES } from '../customsConfig';

export const parseSwatches = (value) => [...new Set(value.match(/#[0-9a-f]{6}/g) ?? [])].slice(0, MAX_SWATCHES);

export const swatchName = (hex) => COLOR_SWATCHES.find((swatch) => swatch.hex === hex)?.name;

// "moss and gold | lilac #d4b8f5, #12ab34". The script turns each hex code into
// a color block in the email.
export const describeColors = (text, swatches) => {
  const picked = parseSwatches(swatches).map((hex) => [swatchName(hex), hex].filter(Boolean).join(' '));
  return [text.trim(), picked.join(', ')].filter(Boolean).join(' | ');
};
