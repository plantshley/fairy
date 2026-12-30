import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Pickr from '@simonwep/pickr';
import '@simonwep/pickr/dist/themes/nano.min.css';
import '@simonwep/pickr/dist/themes/classic.min.css';

// The popup shows recentColors, or a few set colors when there are none.
export const ColorPicker = ({ color, onChange, label, recentColors }) => {
  const pickrRef = useRef(null);
  const buttonRef = useRef(null);
  const [pickrInstance, setPickrInstance] = useState(null);
  const [recentSpot, setRecentSpot] = useState(null); // Where they go in the popup.
  const pickRef = useRef(null);
  const onChangeRef = useRef(onChange);

  // Keep refs up to date
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  // Initialize Pickr only once
  useEffect(() => {
    if (!buttonRef.current || pickrInstance) return;

    // Delay initialization to ensure DOM is ready
    const initTimeout = setTimeout(() => {
      if (!buttonRef.current || pickrInstance) return;

      try {
        // Position the popup:
        //   - Desktop / landscape → open BELOW the swatch
        //   - Mobile / tablet portrait → open ABOVE the swatch
        const isPortraitSmall =
          typeof window !== 'undefined' &&
          window.matchMedia('(orientation: portrait)').matches &&
          window.innerWidth < 1024;
        const pickrPosition = isPortraitSmall ? 'top-middle' : 'bottom-middle';

        const pickr = Pickr.create({
          el: buttonRef.current,
          theme: 'nano',
          default: color || '#ff69b4',
          position: pickrPosition,
          swatches: recentColors ? null : [
            '#ff69b4', '#c5a3ff', '#89cff0', '#98fb98',
            '#ffb347', '#ff6b9d', '#ffffff', '#000000',
          ],
          components: {
            preview: true,
            opacity: false,
            hue: true,
            interaction: {
              hex: false,
              rgba: false,
              hsla: false,
              hsva: false,
              cmyk: false,
              input: false,
              clear: false,
              save: true,
            },
          },
        });

        // Pickr checks for room against the whole page, so on a page taller
        // than the screen the popup can open past the bottom edge. Check
        // against the screen instead.
        const popup = pickr._nanopop;
        if (popup) {
          const update = popup.update;
          popup.update = (options) =>
            update({ ...options, container: new DOMRect(0, 0, window.innerWidth, window.innerHeight) });
        }

        // Track whether the user actually interacted with the picker
        let userChanged = false;
        let colorChanged = false;

        // Update preview button color in real-time
        pickr.on('change', (color) => {
          userChanged = true;
          const pickrButton = pickr.getRoot().button;
          if (pickrButton) {
            pickrButton.style.backgroundColor = color.toHEXA().toString();
          }
        });

        // Set initial color on button after Pickr is created
        setTimeout(() => {
          const pickrButton = pickr.getRoot()?.button; // No root once the picker is removed.
          if (pickrButton) {
            pickrButton.style.backgroundColor = color || '#ff69b4';
          }
        }, 50);

        // Reset interaction flags
        pickr.on('show', () => {
          userChanged = false;
          colorChanged = false;
        });

        // Call onChange when save button is clicked (nano theme)
        pickr.on('save', (color) => {
          if (color && onChangeRef.current) {
            onChangeRef.current(color.toHEXA().toString());
            colorChanged = true;
          }
          pickr.hide();
        });

        // On hide, only commit the picker's current color if the user actually
        // changed it via the picker. Otherwise, an outside-click (e.g. on
        // undo) would clobber that external update.
        pickr.on('hide', () => {
          if (userChanged && !colorChanged) {
            const currentColor = pickr.getColor();
            if (currentColor && onChangeRef.current) {
              onChangeRef.current(currentColor.toHEXA().toString());
            }
          }
          userChanged = false;
          colorChanged = false;
        });

        // Handle swatch clicks
        const pick = (hex) => {
          if (onChangeRef.current) {
            onChangeRef.current(hex);
            colorChanged = true;
          }
          const { app, button } = pickr.getRoot();
          if (app.contains(document.activeElement)) button.focus({ preventScroll: true });
          pickr.hide();
        };
        pickr.on('swatchselect', (color) => pick(color.toHEXA().toString()));
        pickRef.current = pick;

        const spot = document.createElement('div');
        pickr.getRoot().app.querySelector('.pcr-interaction').before(spot);
        setRecentSpot(spot);

        pickrRef.current = pickr;
        setPickrInstance(pickr);
      } catch (error) {
        console.error('Error initializing Pickr:', error);
      }
    }, 100);

    return () => {
      clearTimeout(initTimeout);
      if (pickrRef.current) {
        try {
          pickrRef.current.destroyAndRemove();
        } catch (error) {
          console.error('Error destroying Pickr:', error);
        }
        pickrRef.current = null;
      }
    };
  }, []);

  // Update Pickr color when prop changes
  useEffect(() => {
    if (pickrInstance && color) {
      const currentColor = pickrInstance.getColor();
      if (!currentColor || currentColor.toHEXA().toString().toLowerCase() !== color.toLowerCase()) {
        pickrInstance.setColor(color, true); // silent: update picker UI without firing events
      }
      // Also commit as the "applied" color so the swatch button reflects it,
      // even when it was picked from the popup's own presets. silent=true so no
      // save event fires.
      try {
        pickrInstance.applyColor(true);
      } catch (_) {
        // older Pickr versions may not support applyColor(silent)
      }

      // Manual button background update as a safety net
      const pickrButton = pickrInstance.getRoot()?.button;
      if (pickrButton) {
        pickrButton.style.backgroundColor = color;
      }
    }
  }, [color, pickrInstance]);

  return (
    <div className="flex items-center gap-2">
      <button
        ref={buttonRef}
        type="button"
        className="w-6 h-6 border-2 border-gray-300"
        style={{ backgroundColor: color || '#ff69b4', cursor: 'pointer' }}
      />
      {label && (
        <label className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
          {label}
        </label>
      )}
      {recentSpot && recentColors && createPortal(
        <div className="pcr-recent">
          {recentColors.map((recent) => (
            <button
              key={recent}
              type="button"
              className="swatch-hover"
              aria-label={`recent color ${recent}`}
              title={recent}
              style={{ backgroundColor: recent }}
              onClick={() => pickRef.current?.(recent)}
            />
          ))}
        </div>,
        recentSpot
      )}
    </div>
  );
};
