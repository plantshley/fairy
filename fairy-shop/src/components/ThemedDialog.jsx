// A small pop-up in the site's own style, used in place of the browser's alert
// and confirm. Open it with the useThemedDialog hook. Portaled to <body> like the
// export dialog.
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import { SingleDeco } from './SingleDeco';

// With no cancel text, it only has the one button. With a hideKey, it has a "don't
// show this again" box, and onClose's second argument is whether it's checked.
export const ThemedDialog = ({ theme, title, message, confirm, cancel, danger = false, hideKey, onClose }) => {
  const [dontShowAgain, setDontShowAgain] = useState(false);
  const close = useCallback((answer) => onClose(answer, dontShowAgain), [onClose, dontShowAgain]);
  const panelRef = useRef(null);
  const startRef = useRef(null);
  const pixel = theme?.layout === 'pixel';

  // Focus the safest button, then go back to what opened the dialog.
  useEffect(() => {
    const opener = document.activeElement;
    startRef.current?.focus();
    return () => opener?.focus?.();
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') close(false);
      if (e.key !== 'Tab') return;
      const buttons = [...panelRef.current.querySelectorAll('button, input')];
      const next = (buttons.indexOf(document.activeElement) + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length;
      e.preventDefault();
      buttons[next].focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [close]);

  const dangerText = theme?.isDark ? '#ff9999' : '#cc0000';
  const quietFill = theme?.isDark ? 'rgba(255, 255, 255, 0.15)' : 'rgba(0, 0, 0, 0.08)';
  const dangerFill = theme?.isDark ? '#6b2a4a' : '#ffe0e0';
  const button = (background, color, effect) => (pixel
    ? { className: 'pxbtn flex-1', style: { '--btn-bg': background, '--btn-fg': color } }
    : { className: `${effect} flex-1 py-2 px-4 rounded-full font-bonbon text-base`, style: { background, color } });
  let confirmStyle = button(pixel ? 'var(--d-pink-3)' : 'linear-gradient(135deg, var(--accent-primary), var(--accent-secondary))', 'white', 'text-glow');
  if (danger) confirmStyle = button(dangerFill, dangerText, 'soft-hover');

  return createPortal(
    <motion.div
      className="lowercase-ui fixed inset-0 z-[70] bg-black/30 backdrop-blur-sm flex items-center justify-center p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2 }}
      onClick={() => close(false)}
    >
      <motion.div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="themed-dialog-title"
        aria-describedby={message ? 'themed-dialog-message' : undefined}
        className="themed-dialog w-full max-w-xs rounded-3xl p-5 shadow-2xl text-center"
        style={{ backgroundColor: theme?.isDark ? '#2a1035' : '#ffffff' }}
        initial={{ scale: 0.95 }}
        animate={{ scale: 1 }}
        transition={{ duration: 0.2 }}
        onClick={(e) => e.stopPropagation()}
      >
        <p className="text-xl mb-1" style={{ color: 'var(--accent-primary)' }} aria-hidden="true">
          {theme?.emojis?.filter((emoji) => emoji !== '✨').slice(0, 3).join(' ')}
        </p>
        <h2 id="themed-dialog-title" className={`${pixel ? 'font-kalnia' : 'font-bonbon'} text-2xl`} style={{ color: 'var(--text-primary)' }}>
          <SingleDeco theme={theme} />{title}<SingleDeco theme={theme} />
        </h2>
        {message && (
          <p id="themed-dialog-message" className={`${pixel ? 'font-bonbon text-base' : 'font-mono text-sm'} mt-2`} style={{ color: 'var(--text-primary)' }}>{message}</p>
        )}
        {hideKey && (
          <label className={`${pixel ? 'font-bonbon' : 'font-mono text-xs'} flex items-center justify-center gap-2 mt-3 py-1 cursor-pointer`} style={{ color: 'var(--text-secondary)' }}>
            <input
              type="checkbox"
              className="w-4 h-4 rounded"
              style={{ color: 'var(--accent-primary)' }}
              checked={dontShowAgain}
              onChange={(e) => setDontShowAgain(e.target.checked)}
            />
            don’t show this again
          </label>
        )}
        <div className="flex gap-2 mt-4">
          {cancel && (
            <button type="button" ref={danger ? startRef : undefined} onClick={() => close(false)} {...button(pixel ? '#fff' : quietFill, pixel ? 'var(--d-plum)' : 'var(--text-primary)', 'soft-hover')}>
              {cancel}
            </button>
          )}
          <button type="button" ref={danger ? undefined : startRef} onClick={() => close(true)} {...confirmStyle}>
            {confirm}
          </button>
        </div>
      </motion.div>
    </motion.div>,
    document.body
  );
};
