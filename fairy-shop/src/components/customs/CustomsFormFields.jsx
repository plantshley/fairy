// The customs form itself, shared by the standard and pixel pages. Looks come
// from styles/customs.css; answers and sending come from useCustomsForm.
import { useEffect, useRef } from 'react';
import { BODY_SHAPES, JOTFORM_URL, MAX_PHOTOS, PAYMENT_METHODS, SIZES } from '../../customsConfig';
import { fieldId } from '../../hooks/useCustomsForm';
import '../../styles/customs.css';

const Field = ({ form, name, label, hint, required, children }) => {
  const id = fieldId(name);
  const error = form.errors[name];
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;
  return (
    <div className="cform-field">
      <label htmlFor={id} className="cform-label">
        {label}
        {required && <span className="cform-required" aria-hidden="true"> *</span>}
      </label>
      {children({
        id,
        name,
        className: 'cform-input',
        value: form.values[name],
        onChange: (e) => form.setValue(name, e.target.value),
        'aria-required': required || undefined,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': describedBy,
      })}
      {hint && <p id={`${id}-hint`} className="cform-hint">{hint}</p>}
      {error && <p id={`${id}-error`} className="cform-error">{error}</p>}
    </div>
  );
};

const TextField = ({ multiline, inputProps, ...field }) => (
  <Field {...field}>
    {(props) => (multiline ? <textarea rows={5} {...props} {...inputProps} /> : <input type="text" {...props} {...inputProps} />)}
  </Field>
);

const SelectField = ({ options, ...field }) => (
  <Field {...field}>
    {(props) => (
      <select {...props}>
        <option value="">Choose one</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>{option.label ?? option.value}</option>
        ))}
      </select>
    )}
  </Field>
);

const asOptions = (list) => list.map((value) => ({ value }));

const ImageTile = ({ url, alt, onRemove, removeLabel, disabled }) => (
  <div className="cform-tile">
    <img src={url} alt={alt} />
    <button type="button" className="cform-tile-remove" onClick={onRemove} aria-label={removeLabel} disabled={disabled}>×</button>
  </div>
);

const DesignAttachment = ({ form, onEditCreature, sending }) => (
  <div className="cform-design">
    {form.design && (
      <ImageTile
        url={form.design.url}
        alt="Your creature design"
        removeLabel="Remove your creature design"
        onRemove={form.removeDesign}
        disabled={sending}
      />
    )}
    <p className="cform-hint">
      {form.design
        ? 'Your creature is attached. '
        : 'You can also use the kirametki designer to create exactly what your vision is (ﾉ◕ヮ◕)ﾉ*:･ﾟ✧ '}
      <button type="button" className="cform-link" onClick={onEditCreature} disabled={sending}>
        {form.design ? 'Edit my creature' : 'Build a creature'}
      </button>
    </p>
  </div>
);

export const CustomsFormFields = ({ form, onEditCreature }) => {
  const { values, setValue, status } = form;
  const sending = status === 'sending';
  const shape = BODY_SHAPES.find((s) => s.value === values.bodyShape);

  return (
    <form className="cform" onSubmit={form.submit} noValidate aria-busy={sending}>
      {/* Locked while sending, so nothing is typed after the answers have left. */}
      <fieldset className="cform-body" disabled={sending}>
        <p className="cform-hint">Fields marked * are required.</p>

        <TextField form={form} name="name" label="Your name" required hint="Any preferred pseudonym works too!" inputProps={{ maxLength: 100, autoComplete: 'name' }} />
        <TextField form={form} name="contact" label="Your email or Instagram" required hint="Enter your preferred method of contact (^_^)" inputProps={{ maxLength: 200, autoCapitalize: 'none' }} />

        <SelectField form={form} name="bodyShape" label="Base body shape" required options={BODY_SHAPES} />
        {shape?.examples.length > 0 && (
          <div className="cform-examples">
            {shape.examples.map((src, i) => (
              <img key={src} src={src} alt={`${shape.value} example ${i + 1}`} loading="lazy" />
            ))}
          </div>
        )}
        {values.bodyShape === 'Other' && (
          <TextField form={form} name="bodyOther" label="Describe the body shape" required multiline inputProps={{ rows: 3, maxLength: 500 }} />
        )}

        <TextField form={form} name="theme" label="Theme" required hint="For example: fairy, clown, pet, galaxy, spring, flower, or spooky" inputProps={{ maxLength: 300 }} />
        <TextField form={form} name="colors" label="Colors" required inputProps={{ maxLength: 300 }} />
        <SelectField form={form} name="size" label="Size preference" required options={asOptions(SIZES)} />
        <TextField form={form} name="budget" label="Approx. budget ($)" required inputProps={{ inputMode: 'decimal', maxLength: 12, placeholder: '0.00' }} />
        <SelectField form={form} name="payment" label="Payment method preference" required options={asOptions(PAYMENT_METHODS)} />
        <TextField form={form} name="country" label="Country (for shipping)" required inputProps={{ maxLength: 100, autoComplete: 'country-name' }} />
        <TextField form={form} name="allergies" label="Material allergies?" hint="For example: nylon or cotton" inputProps={{ maxLength: 300 }} />
        <TextField form={form} name="notes" label="Other notes, preferences, or a more detailed description" multiline inputProps={{ maxLength: 5000 }} />

        <fieldset className="cform-field">
          <legend className="cform-label">Your creature design and reference pictures</legend>
          <p className="cform-hint">
            Upload any pictures you would like me to use as a reference. This can be your own drawing, an image of a pet, or an image
            with the general vibe or theme you would like!
          </p>

          <DesignAttachment form={form} onEditCreature={onEditCreature} sending={sending} />

          {form.photos.length > 0 && (
            <div className="cform-tiles">
              {form.photos.map((photo, i) => (
                <ImageTile
                  key={photo.id}
                  url={photo.url}
                  alt={`Reference picture ${i + 1}: ${photo.name}`}
                  removeLabel={`Remove reference picture ${i + 1}`}
                  onRemove={() => form.removePhoto(photo.id)}
                  disabled={sending}
                />
              ))}
            </div>
          )}
          {form.photos.length < MAX_PHOTOS && (
            <label className="cform-upload">
              <input
                type="file"
                accept="image/*"
                multiple
                className="cform-file"
                disabled={form.addingPhotos || sending}
                aria-describedby="customs-photo-status"
                onChange={(e) => {
                  form.addPhotos(e.target.files);
                  // Lets the same file be picked again after it is removed.
                  e.target.value = '';
                }}
              />
              <span>{form.addingPhotos ? 'Adding…' : `Add pictures (${form.photos.length} of ${MAX_PHOTOS})`}</span>
            </label>
          )}
          <div id="customs-photo-status" role="status">
            {form.photoError && <p className="cform-error">{form.photoError}</p>}
            {form.photosLost && (
              <p className="cform-error">Your answers were saved, but your pictures weren’t. Add them again before sending.</p>
            )}
            {form.designLost && !form.design && (
              <p className="cform-error">Your creature is no longer attached. Select “Build a creature” to send it again.</p>
            )}
          </div>
        </fieldset>

        <fieldset className="cform-field">
          <legend className="cform-label">Would you like me to make additional design suggestions based on your theme?</legend>
          <div className="cform-choices">
            {['Yes', 'No'].map((option) => (
              <label key={option} className="cform-choice">
                <input
                  type="radio"
                  name="suggestions"
                  value={option}
                  checked={values.suggestions === option}
                  onChange={() => setValue('suggestions', option)}
                />
                {option}
              </label>
            ))}
          </div>
        </fieldset>

        <label className="cform-choice">
          <input type="checkbox" checked={values.wantsConfirmation} onChange={(e) => setValue('wantsConfirmation', e.target.checked)} />
          Email me a confirmation that my request was sent
        </label>
        {values.wantsConfirmation && (
          <TextField form={form} name="confirmEmail" label="Email for the confirmation" required hint="Check your spam folder if you don't see it ♡" inputProps={{ type: 'email', maxLength: 200, autoComplete: 'email' }} />
        )}

        {/* Bots fill this in; people never see it. */}
        <div className="cform-trap" aria-hidden="true">
          <label>Leave this blank<input type="text" name="leave_blank" tabIndex={-1} autoComplete="off" /></label>
        </div>
      </fieldset>

      <button type="submit" className="cform-submit" disabled={sending || form.addingPhotos}>
        {sending ? 'Sending…' : status === 'failed' ? 'Try again' : 'Send request'}
      </button>
      <div role="status">
        {sending && <p className="cform-hint">Sending your request. Pictures can take up to a minute.</p>}
      </div>
      <div role="alert">
        {Object.keys(form.errors).length > 0 && <p className="cform-error">Check the fields marked above.</p>}
        {status === 'failed' && (
          <p className="cform-error">
            {form.failure} Your answers are still here. If it keeps happening, use the{' '}
            <a href={JOTFORM_URL} target="_blank" rel="noopener noreferrer">backup form</a>.
          </p>
        )}
      </div>
    </form>
  );
};

export const CustomsThanks = ({ onBack }) => {
  const headingRef = useRef(null);
  useEffect(() => headingRef.current?.focus({ preventScroll: true }), []);
  return (
    <div className="cform cform-thanks">
      <h2 ref={headingRef} tabIndex={-1}>Your request was sent!</h2>
      <p>After I review and accept your submission, I will contact you with design sketches and a price estimate (^_^)</p>
      <p>Look out for a DM from @kirametki or an email from me.</p>
      <p>Thank you! 💖🌷🌈</p>
      <button type="button" className="cform-submit" onClick={onBack}>Back to links</button>
    </div>
  );
};
