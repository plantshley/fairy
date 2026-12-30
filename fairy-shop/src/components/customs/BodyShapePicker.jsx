// The base body shape question: a grid of the Build page's body drawings. Each
// square is a radio button, so arrow keys and screen readers work as usual.
import { BODY_SHAPES } from '../../customsConfig';

// id goes on the first radio button, so the form can move focus here on an error.
export const BodyShapePicker = ({ id, legend, value, error, onChange }) => (
  <fieldset className="cform-field" role="radiogroup" aria-required="true" aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined}>
    <legend className="cform-label">{legend}</legend>
    {/* Above the grid, which can fill a phone screen. */}
    {error && <p id={`${id}-error`} className="cform-error">{error}</p>}
    <div className="cform-bodies">
      {BODY_SHAPES.map((shape, i) => (
        <label key={shape.value} className="cform-body-tile">
          <input
            id={i === 0 ? id : undefined}
            type="radio"
            name={id}
            value={shape.value}
            checked={value === shape.value}
            onChange={() => onChange(shape.value)}
          />
          {shape.drawing
            ? <img src={shape.drawing} alt="" width="320" height="320" draggable={false} />
            : <span className="cform-body-other" aria-hidden="true">?</span>}
          <span className="cform-body-name">{shape.value.replace(' Friend', '')}</span>
        </label>
      ))}
    </div>
  </fieldset>
);
