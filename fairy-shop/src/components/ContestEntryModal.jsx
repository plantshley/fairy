// Design contest entry, opened over the Build page so people can enter, keep
// designing, and enter again. Portaled to <body> like the export dialog.
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import { CONTEST_RULES, CONTEST_TITLE } from '../contestConfig';
import { blobToBase64, createSubmissionId, sendSubmission } from '../utils/customsApi';
import { trackEvent } from '../utils/analytics';
import { SparkleButton } from './customs/SparkleButton';
import { SingleDeco } from './SingleDeco';
import '../styles/customs.css';

// The pop-up is lowercase, apart from the name Instagram.
const keepInstagram = (text) =>
  text.split(/(Instagram)/).map((part, i) => (i % 2 ? <span key={i} className="keep-case">{part}</span> : part));

const HANDLE_KEY = 'fairy-contest-handle';

const loadHandle = () => {
  try {
    return localStorage.getItem(HANDLE_KEY) ?? '';
  } catch {
    return '';
  }
};

// design: { blob, url, signature }. The opener owns the URL and revokes it after closing.
export const ContestEntryModal = ({ design, theme, onClose }) => {
  const [handle, setHandle] = useState(loadHandle);
  const [designName, setDesignName] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState(null);
  const submissionId = useRef(null);
  const dialogRef = useRef(null);

  // Move focus into the dialog, then back to the button that opened it.
  useEffect(() => {
    const opener = document.activeElement;
    dialogRef.current?.focus();
    return () => opener?.focus?.();
  }, []);

  useEffect(() => {
    if (result) dialogRef.current?.focus();
  }, [result]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && !sending) onClose();
      if (e.key !== 'Tab') return;
      const items = dialogRef.current?.querySelectorAll('button:not(:disabled), summary, input:not([tabindex="-1"])');
      if (!items?.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || active === dialogRef.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, sending]);

  // An edit after a failed send is a different entry, so it needs a new ID.
  const edit = (setter) => (value) => {
    submissionId.current = null;
    setError('');
    setter(value);
  };

  const submit = async (event) => {
    event.preventDefault();
    if (sending) return;
    if (!handle.trim()) return setError('Enter your Instagram handle.');
    if (!agreed) return setError('Agree to the rules to enter.');

    setSending(true);
    setError('');
    submissionId.current ??= createSubmissionId();
    try {
      const response = await sendSubmission({
        type: 'contest',
        submissionId: submissionId.current,
        trap: event.target.elements.leave_blank?.value ?? '',
        handle,
        designName,
        agreed,
        design: await blobToBase64(design.blob),
        signature: design.signature,
      });
      try {
        localStorage.setItem(HANDLE_KEY, handle.trim());
      } catch {
        // The handle just won't be filled in next time.
      }
      setResult(response);
      trackEvent('contest_entry_sent', { design_count: response.designs });
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  return createPortal(
    <motion.div
      className="lowercase-ui fixed inset-0 z-[60] bg-black/40 backdrop-blur-sm flex items-center justify-center p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      onClick={() => !sending && onClose()}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="contest-title"
        className="w-full max-w-md max-h-full overflow-y-auto rounded-2xl p-5 shadow-2xl outline-none"
        style={{ backgroundColor: theme?.isDark ? '#2a1035' : '#ffffff' }}
        onClick={(e) => e.stopPropagation()}
      >
        {result ? (
          <div className="cform cform-thanks">
            <h2 id="contest-title">You’re in!</h2>
            <p>Your design is entry #{result.entry}.</p>
            <p>
              {result.designs === 1 ? 'You’ve entered 1 design' : `You’ve entered ${result.designs} designs`}, which adds{' '}
              {result.bonus} entries to the giveaway.
            </p>
            <button type="button" className="cform-submit" onClick={onClose}>Keep designing</button>
          </div>
        ) : (
          <form className="cform" onSubmit={submit} noValidate aria-busy={sending}>
            <h2 id="contest-title" className="text-lg font-bold text-center">
              <SingleDeco theme={theme} />{CONTEST_TITLE}<SingleDeco theme={theme} />
            </h2>
            <img
              src={design.url}
              alt="Your design"
              className="mx-auto max-h-48 max-w-full rounded-xl"
              style={{ background: '#ffffff' }}
            />

            <div className="cform-field">
              <label htmlFor="contest-handle" className="cform-label">{keepInstagram('Instagram handle')}<span className="cform-required" aria-hidden="true"> *</span></label>
              <input id="contest-handle" type="text" className="cform-input" value={handle} maxLength={100} placeholder="@yourname" autoCapitalize="none" autoCorrect="off" spellCheck={false} aria-required="true" aria-describedby="contest-error" onChange={(e) => edit(setHandle)(e.target.value)} />
            </div>
            <div className="cform-field">
              <label htmlFor="contest-name" className="cform-label">Design name (optional)</label>
              <input id="contest-name" type="text" className="cform-input" value={designName} maxLength={80} onChange={(e) => edit(setDesignName)(e.target.value)} />
            </div>

            <details>
              <summary className="cursor-pointer font-semibold mb-2">Contest rules</summary>
              <ul className="cform-rules keep-case">
                {CONTEST_RULES.map((rule) => <li key={rule}>{rule}</li>)}
              </ul>
            </details>
            <label className="cform-choice keep-case">
              <input type="checkbox" checked={agreed} aria-required="true" onChange={(e) => edit(setAgreed)(e.target.checked)} />
              I agree to the rules, and @kirametki can post my design and handle publicly for voting
            </label>

            <div className="cform-trap" aria-hidden="true">
              <label>Leave this blank<input type="text" name="leave_blank" tabIndex={-1} autoComplete="off" /></label>
            </div>

            <div id="contest-error" role="alert">{error && <p className="cform-error">{keepInstagram(error)}</p>}</div>
            <SparkleButton type="submit" className="cform-submit cform-long" currentTheme={theme} disabled={sending}>
              <SingleDeco theme={theme} n={1} />{sending ? 'Sending…' : 'Enter this design'}<SingleDeco theme={theme} n={1} />
            </SparkleButton>
            <button type="button" className="cform-button cform-quiet" onClick={onClose} disabled={sending}>Cancel</button>
          </form>
        )}
      </div>
    </motion.div>,
    document.body
  );
};
