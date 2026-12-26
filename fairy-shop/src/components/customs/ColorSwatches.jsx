// Swatches for the Colors question: tap ready-made colors, or mix one with the
// same picker the Build page uses.
import { COLOR_SWATCHES, MAX_SWATCHES } from '../../customsConfig';
import { parseSwatches, swatchName } from '../../utils/swatches';
import { ColorPicker } from '../ColorPicker';

export const ColorSwatches = ({ value, onChange, disabled }) => {
  const picked = parseSwatches(value);
  const full = picked.length >= MAX_SWATCHES;

  const add = (hex) => {
    const color = hex.slice(0, 7).toLowerCase();
    if (!full && !picked.includes(color)) onChange([...picked, color].join(','));
  };
  const remove = (hex) => onChange(picked.filter((color) => color !== hex).join(','));

  return (
    <div className="cform-swatches" role="group" aria-label="Color swatches">
      <div className="cform-swatch-grid">
        {COLOR_SWATCHES.map(({ name, hex }) => {
          const on = picked.includes(hex);
          return (
            <button
              key={hex}
              type="button"
              className="cform-swatch"
              style={{ backgroundColor: hex }}
              title={name}
              aria-label={name}
              aria-pressed={on}
              disabled={disabled || (full && !on)}
              onClick={() => (on ? remove(hex) : add(hex))}
            >
              {on && <span aria-hidden="true">♡</span>}
            </button>
          );
        })}
      </div>
      {!full && (
        <div className="cform-swatch-custom">
          <ColorPicker color="#ff9dda" onChange={add} />
          <span className="cform-hint">or mix your own color</span>
        </div>
      )}
      {picked.length > 0 && (
        <ul className="cform-picked" aria-label="Picked colors">
          {picked.map((hex) => (
            <li key={hex}>
              <span className="cform-picked-dot" style={{ backgroundColor: hex }} aria-hidden="true" />
              {swatchName(hex) ?? hex}
              <button type="button" onClick={() => remove(hex)} disabled={disabled} aria-label={`Remove ${swatchName(hex) ?? hex}`}>×</button>
            </li>
          ))}
        </ul>
      )}
      <p className="cform-hint" role="status">
        {full && `That’s all ${MAX_SWATCHES} swatches. Remove one to pick another.`}
      </p>
    </div>
  );
};
