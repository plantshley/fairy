import { useCallback, useRef, useState } from 'react';
import { ThemedDialog } from '../components/ThemedDialog';

/**
 * Pop-ups in the site's style. Render `dialog` somewhere in the component.
 *   await ask({ title, message, confirm, cancel, danger }) resolves to true or false.
 *   tell({ title, message }) shows a note with an ok button.
 */
export const useThemedDialog = (theme) => {
  const [open, setOpen] = useState(null);
  const closeRef = useRef(null);

  const ask = useCallback((options) => new Promise((resolve) => {
    closeRef.current?.(false); // A new pop-up takes the place of an open one.
    const onClose = (answer) => {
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
