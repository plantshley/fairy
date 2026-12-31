import { useCallback, useRef, useState } from 'react';
import { ThemedDialog } from '../components/ThemedDialog';

const isHidden = (key) => {
  try {
    return !!key && localStorage.getItem(key) === 'true';
  } catch {
    return false; // Storage is blocked.
  }
};
const hide = (key) => {
  try {
    localStorage.setItem(key, 'true');
  } catch {
    // Storage is blocked, so it shows again next time.
  }
};

/**
 * Pop-ups in the site's style. Render `dialog` somewhere in the component.
 *   await ask({ title, message, confirm, cancel, danger }) resolves to true or false.
 *   tell({ title, message }) shows a note with an ok button.
 * With a hideKey, the pop-up has a "don't show this again" box. Once someone checks
 * it, ask resolves to true right away. The choice is stored under that key.
 */
export const useThemedDialog = (theme) => {
  const [open, setOpen] = useState(null);
  const closeRef = useRef(null);

  const ask = useCallback((options) => new Promise((resolve) => {
    if (isHidden(options.hideKey)) {
      resolve(true);
      return;
    }
    closeRef.current?.(false); // A new pop-up takes the place of an open one.
    const onClose = (answer, dontShowAgain = false) => {
      if (dontShowAgain) hide(options.hideKey);
      closeRef.current = null;
      setOpen(null);
      resolve(answer);
    };
    closeRef.current = onClose;
    setOpen({ ...options, onClose });
  }), []);
  const tell = useCallback((options) => ask({ confirm: 'ok', ...options }), [ask]);

  return { ask, tell, dialog: open && <ThemedDialog key={open.title} theme={theme} {...open} /> };
};
