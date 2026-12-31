// The customs form itself, shared by the standard and pixel pages. Looks come
// from styles/customs.css; answers and sending come from useCustomsForm.
import { createContext, useContext, useEffect, useRef } from 'react';
import { BODY_SHAPES, JOTFORM_URL, MAX_CREATURES, MAX_PHOTOS, PAYMENT_METHODS, SIZES } from '../../customsConfig';
import { creatureKey, fieldId } from '../../hooks/useCustomsForm';
import { useThemedDialog } from '../../hooks/useThemedDialog';
import { prepareBuilder, wouldReplaceDesign } from '../../utils/customsHandoff';
import { BodyShapePicker } from './BodyShapePicker';
import { ColorSwatches } from './ColorSwatches';
import { SparkleButton } from './SparkleButton';
import { ThemedSelect } from './ThemedSelect';
import '../../styles/customs.css';

const ThemeContext = createContext(null);

// A text decoration from the current theme. Themes have at least four, and n
// picks one. Labels and notes are numbered down the page (a field's note is its
// label's number plus one), so the same one never shows twice in a row.
const Deco = ({ n = 0 }) => {
  const decorations = useContext(ThemeContext)?.decorations ?? ['♡'];
  return <span className="cform-deco" aria-hidden="true">{decorations[n % decorations.length]}</span>;
};

const LabelText = ({ deco, required, children }) => (
  <>
    {children}
    {required && <span className="cform-required" aria-hidden="true"> *</span>} <Deco n={deco} />
  </>
);

const Hint = ({ deco, children, ...props }) => (
  <p className="cform-hint" {...props}>{children} <Deco n={deco} /></p>
);

// scope: where a field's answer lives, either the whole request or one creature.
const Field = ({ scope, name, label, hint, deco, required, children }) => {
  const id = fieldId(scope.keyOf(name));
  const error = scope.errors[scope.keyOf(name)];
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;
  return (
    <div className="cform-field">
      <label htmlFor={id} className="cform-label"><LabelText deco={deco} required={required}>{label}</LabelText></label>
      {children({
        id,
        name,
        className: 'cform-input',
        value: scope.values[name],
        'aria-required': required || undefined,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': describedBy,
      })}
      {hint && <Hint id={`${id}-hint`} deco={deco + 1}>{hint}</Hint>}
      {error && <p id={`${id}-error`} className="cform-error">{error}</p>}
    </div>
  );
};

const TextField = ({ multiline, inputProps, ...field }) => (
  <Field {...field}>
    {(props) => {
      const Input = multiline ? 'textarea' : 'input';
      return (
        <Input
          {...(multiline ? { rows: 5 } : { type: 'text' })}
          {...props}
          {...inputProps}
          onChange={(e) => field.scope.setValue(field.name, e.target.value)}
        />
      );
    }}
  </Field>
);

const SelectField = ({ options, ...field }) => (
  <Field {...field}>
    {(props) => <ThemedSelect {...props} options={options} onSelect={(value) => field.scope.setValue(field.name, value)} />}
  </Field>
);

const asOptions = (list) => list.map((value) => ({ value }));

const ImageTile = ({ image, alt, removeLabel, onRemove, disabled }) => (
  <div className="cform-tile">
    <img src={image.url} alt={alt} />
    <button type="button" className="cform-tile-remove" onClick={onRemove} aria-label={removeLabel} disabled={disabled}>×</button>
  </div>
);

// Shown beside what it's about. at: 'count', 'list', 'end', or a creature's ID.
const Notice = ({ form, at, focus }) =>
  form.notice?.at === at && (
    <p className={form.notice.error ? 'cform-error' : 'cform-notice'}>
      {form.notice.text}{' '}
      {form.notice.undo && (
        <button type="button" className="cform-link" onClick={form.undo} disabled={form.picturesBusy} autoFocus={focus}>undo</button>
      )}
    </p>
  );

const CreatureCount = ({ form }) => {
  const { creatures } = form.values;
  const last = creatures[creatures.length - 1];
  return (
    <div className="cform-field" role="group" aria-labelledby="customs-count-label">
      <span id="customs-count-label" className="cform-label"><LabelText deco={1}>How many creatures would you like?</LabelText></span>
      <div className="cform-stepper">
        <button type="button" onClick={() => form.removeCreature(last.id, 'count')} disabled={creatures.length < 2 || form.picturesBusy} aria-label="One fewer creature">−</button>
        <output id="customs-count" aria-live="polite">{creatures.length}</output>
        <button type="button" onClick={form.addCreature} disabled={creatures.length >= MAX_CREATURES} aria-label="One more creature">+</button>
      </div>
      <Hint deco={2}>Up to {MAX_CREATURES} in one request</Hint>
      <div role="status">
        <Notice form={form} at="count" />
      </div>
    </div>
  );
};

const CreaturePictures = ({ form, creature, prefix, onOpenBuilder, sending }) => {
  const theme = useContext(ThemeContext);
  const mine = form.images.filter((image) => image.creatureId === creature.id);
  const design = mine.find((image) => image.kind === 'design');
  const photos = mine.filter((image) => image.kind === 'photo');
  const total = form.images.filter((image) => image.kind === 'photo').length;
  const adding = form.addingTo === creature.id;
  const statusId = fieldId(creatureKey(creature.id, 'photo-status'));

  return (
    <fieldset className="cform-field">
      <legend className="cform-label"><LabelText deco={15}>Your creature design and reference pictures</LabelText></legend>
      <Hint deco={16}>
        Upload any pictures you would like me to use as a reference. This can be your own drawing, an image of a pet, or an image
        with the general vibe or theme you would like!
      </Hint>

      <div className="cform-design">
        {design && (
          <ImageTile
            image={design}
            alt={`${prefix}Your creature design`}
            removeLabel={`${prefix}Remove your creature design`}
            onRemove={() => form.removeImage(design.id)}
            disabled={sending}
          />
        )}
        <p className="cform-hint">
          {design
            ? 'Your creature is attached ♡'
            : 'You can also use the kirametki designer to create exactly what your vision is (ﾉ◕ヮ◕)ﾉ*:･ﾟ✧'}
        </p>
      </div>
      {photos.length > 0 && (
        <div className="cform-tiles">
          {photos.map((photo, i) => (
            <ImageTile
              key={photo.id}
              image={photo}
              alt={`${prefix}Reference picture ${i + 1}: ${photo.name}`}
              removeLabel={`${prefix}Remove reference picture ${i + 1}`}
              onRemove={() => form.removeImage(photo.id)}
              disabled={sending}
            />
          ))}
        </div>
      )}
      <div className="cform-row">
        {total < MAX_PHOTOS && (
          <label className="cform-upload">
            <input
              type="file"
              accept="image/*"
              multiple
              className="cform-file"
              disabled={form.picturesBusy || sending}
              aria-describedby={statusId}
              onChange={(e) => {
                form.addPhotos(creature.id, e.target.files);
                // Lets the same file be picked again after it is removed.
                e.target.value = '';
              }}
            />
            <span>{adding ? 'adding…' : `📷 add pictures (${total} of ${MAX_PHOTOS})`}</span>
          </label>
        )}
        <SparkleButton
          type="button"
          className="cform-button"
          currentTheme={theme}
          onClick={() => onOpenBuilder(creature.id)}
          disabled={sending || form.picturesBusy}
        >
          {design ? '🎨 edit my creature' : '🎨 build a creature'}
        </SparkleButton>
      </div>
      <div id={statusId} role="status">
        {form.photoError?.creatureId === creature.id && <p className="cform-error">{form.photoError.text}</p>}
      </div>
    </fieldset>
  );
};

const CreatureCard = ({ form, creature, index, onOpenBuilder, sending }) => {
  const several = form.values.creatures.length > 1;
  const shape = BODY_SHAPES.find((s) => s.value === creature.bodyShape);
  const scope = {
    values: creature,
    errors: form.errors,
    keyOf: (name) => creatureKey(creature.id, name),
    setValue: (name, value) => form.setCreatureValue(creature.id, name, value),
  };
  const headingId = fieldId(creatureKey(creature.id, 'heading'));

  return (
    <section
      id={fieldId(creatureKey(creature.id, 'card'))}
      tabIndex={-1}
      className={several ? 'cform-creature is-card' : 'cform-creature'}
      aria-labelledby={several ? headingId : undefined}
      aria-label={several ? undefined : 'Your creature'}
    >
      {several && (
        <div className="cform-creature-top">
          <h2 id={headingId}><Deco n={5} /> creature {index + 1} <Deco n={5} /></h2>
          <button type="button" className="cform-link" onClick={() => form.removeCreature(creature.id, 'list')} disabled={form.picturesBusy} aria-label={`Remove creature ${index + 1}`}>
            remove
          </button>
        </div>
      )}
      <div role="status">
        <Notice form={form} at={creature.id} />
      </div>

      <BodyShapePicker
        id={fieldId(scope.keyOf('bodyShape'))}
        legend={<LabelText deco={7} required>Base body shape</LabelText>}
        value={creature.bodyShape}
        error={form.errors[scope.keyOf('bodyShape')]}
        onChange={(value) => scope.setValue('bodyShape', value)}
      />
      {shape?.examples.length > 0 && (
        <div className="cform-examples">
          {shape.examples.map((src, i) => (
            <img key={src} src={src} alt={`${shape.value} example ${i + 1}`} loading="lazy" />
          ))}
        </div>
      )}
      {creature.bodyShape === 'Other' && (
        <TextField scope={scope} name="bodyOther" label="Describe the body shape" deco={8} required multiline inputProps={{ rows: 3, maxLength: 500 }} />
      )}

      <TextField scope={scope} name="theme" label="Theme" deco={9} hint="For example: fairy, clown, pet, galaxy, spring, flower, or spooky" inputProps={{ maxLength: 300 }} />
      <TextField scope={scope} name="colors" label="Colors" deco={11} hint="Type your colors, pick swatches, or do both" inputProps={{ maxLength: 300 }} />
      <ColorSwatches value={creature.swatches} onChange={(value) => scope.setValue('swatches', value)} disabled={sending} />
      <SelectField scope={scope} name="size" label="Size preference" deco={13} required options={asOptions(SIZES)} />
      <TextField scope={scope} name="notes" label="Other notes, preferences, or a more detailed description" deco={14} multiline inputProps={{ maxLength: 5000 }} />
      <CreaturePictures form={form} creature={creature} prefix={several ? `Creature ${index + 1}: ` : ''} onOpenBuilder={onOpenBuilder} sending={sending} />
    </section>
  );
};

export const CustomsFormFields = ({ form, currentTheme, onEditCreature }) => {
  const { values, setValue, status } = form;
  const sending = status === 'sending';
  const several = values.creatures.length > 1;
  const scope = { values, errors: form.errors, keyOf: (name) => name, setValue };
  const { ask, dialog } = useThemedDialog(currentTheme);

  const openBuilder = async (creatureId) => {
    if (wouldReplaceDesign(creatureId) && !await ask({
      title: 'replace your saved design?',
      message: 'if you edit this creature, you’ll lose the other design you saved on the build page.',
      confirm: 'replace',
      cancel: 'keep it',
      danger: true,
    })) return;
    prepareBuilder(creatureId);
    onEditCreature();
  };

  return (
    <ThemeContext.Provider value={currentTheme}>
      {dialog}
      <form className="cform" onSubmit={form.submit} noValidate aria-busy={sending}>
        {/* Locked while sending, so nothing is typed after the answers have left. */}
        <fieldset className="cform-body" disabled={sending}>
          <Hint deco={0}>Fields marked * are required</Hint>

          <CreatureCount form={form} />
          <TextField scope={scope} name="name" label="Your name" deco={3} required hint="Any preferred pseudonym works too!" inputProps={{ maxLength: 100, autoComplete: 'name' }} />
          <TextField scope={scope} name="contact" label="Your email or Instagram" deco={5} required hint="Enter your preferred method of contact (^_^)" inputProps={{ maxLength: 200, autoCapitalize: 'none' }} />

          <div role="status">
            {form.imagesLost && (
              <p className="cform-error">Your answers were saved, but your pictures weren’t. Add them again before sending.</p>
            )}
          </div>
          {values.creatures.map((creature, index) => (
            <CreatureCard
              key={creature.id}
              form={form}
              creature={creature}
              index={index}
              sending={sending}
              onOpenBuilder={openBuilder}
            />
          ))}
          <Notice form={form} at="list" focus />
          {values.creatures.length < MAX_CREATURES && (
            <button type="button" className="cform-button cform-quiet" onClick={form.addCreature}>+ add another creature</button>
          )}

          <TextField scope={scope} name="budget" label={several ? 'Approx. budget for all your creatures ($)' : 'Approx. budget ($)'} deco={17} required inputProps={{ inputMode: 'decimal', maxLength: 12, placeholder: '0.00' }} />
          <SelectField scope={scope} name="payment" label="Payment method preference" deco={18} required options={asOptions(PAYMENT_METHODS)} />
          <TextField scope={scope} name="country" label="Country (for shipping)" deco={19} required inputProps={{ maxLength: 100, autoComplete: 'country-name' }} />
          <TextField scope={scope} name="allergies" label="Material allergies?" deco={20} hint="For example: nylon or cotton" inputProps={{ maxLength: 300 }} />

          <fieldset className="cform-field">
            <legend className="cform-label"><LabelText deco={22}>Would you like me to make additional design suggestions based on your request?</LabelText></legend>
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
            <TextField scope={scope} name="confirmEmail" label="Email for the confirmation" deco={23} required hint="Check your spam folder if you don't see it ♡" inputProps={{ type: 'email', maxLength: 200, autoComplete: 'email' }} />
          )}

          {/* Bots fill this in; people never see it. */}
          <div className="cform-trap" aria-hidden="true">
            <label>Leave this blank<input type="text" name="leave_blank" tabIndex={-1} autoComplete="off" /></label>
          </div>
        </fieldset>

        <SparkleButton type="submit" className="cform-submit" currentTheme={currentTheme} disabled={sending || form.picturesBusy}>
          <Deco />
          {sending ? 'sending…' : status === 'failed' ? 'try again' : 'send request'}
          <Deco />
        </SparkleButton>
        <div className="cform-actions">
          <button type="button" className="cform-button cform-quiet" onClick={form.saveForLater} disabled={sending || form.restoring}>save for later</button>
          <button type="button" className="cform-button cform-quiet" onClick={form.clearForm} disabled={sending || form.picturesBusy}>clear form</button>
        </div>
        <div role="status">
          {sending && <p className="cform-hint">Sending your request. Pictures can take up to a minute.</p>}
          <Notice form={form} at="end" />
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
    </ThemeContext.Provider>
  );
};

export const CustomsThanks = ({ currentTheme, onBack }) => {
  const headingRef = useRef(null);
  useEffect(() => headingRef.current?.focus({ preventScroll: true }), []);
  return (
    <div className="cform cform-thanks">
      <h2 ref={headingRef} tabIndex={-1}>Your request was sent!</h2>
      <p>After I review and accept your submission, I will contact you with design sketches and a price estimate (^_^)</p>
      <p>Look out for a DM from @kirametki or an email from me ~ 💕</p>
      <p>Thank you! 💖🌷🌈</p>
      <SparkleButton type="button" className="cform-submit" currentTheme={currentTheme} onClick={onBack}>back to links</SparkleButton>
    </div>
  );
};
