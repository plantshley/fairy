// Dropdown styled by the site instead of the browser. Keyboard and screen reader
// behavior follows the ARIA "select-only combobox" pattern: focus stays on the
// button, and aria-activedescendant points at the highlighted option.
import { useEffect, useRef, useState } from 'react';

const TYPE_AHEAD_MS = 600;

export const ThemedSelect = ({ id, name, value, options, onSelect, className, placeholder = 'Choose one', ...aria }) => {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const listRef = useRef(null);
  const typed = useRef({ text: '', at: 0 });
  const moved = useRef(false); // Whether they highlighted an option with the keyboard

  const selected = options.findIndex((option) => option.value === value);
  const labelOf = (option) => option.label ?? option.value;

  const show = (index = Math.max(selected, 0)) => {
    moved.current = false;
    setActive(index);
    setOpen(true);
  };

  const choose = (index) => {
    if (options[index].value !== value) onSelect(options[index].value);
    setOpen(false);
  };

  useEffect(() => {
    if (open) listRef.current?.children[active]?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);

  const typeAhead = (key) => {
    const now = Date.now();
    const text = (now - typed.current.at > TYPE_AHEAD_MS ? '' : typed.current.text) + key.toLowerCase();
    typed.current = { text, at: now };
    const match = options.findIndex((option) => labelOf(option).toLowerCase().startsWith(text));
    if (match === -1) return;
    show(match);
    moved.current = true;
  };

  const onKeyDown = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // A space partway through typing a name, like "small with", is part of it.
    if (e.key === ' ' && typed.current.text && Date.now() - typed.current.at < TYPE_AHEAD_MS) {
      e.preventDefault();
      typeAhead(' ');
      return;
    }
    const last = options.length - 1;
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
        e.preventDefault();
        show();
      } else if (e.key.length === 1) {
        typeAhead(e.key);
      }
      return;
    }
    const moves = {
      ArrowDown: Math.min(active + 1, last),
      ArrowUp: Math.max(active - 1, 0),
      Home: 0,
      End: last,
    };
    if (e.key in moves) {
      e.preventDefault();
      moved.current = true;
      setActive(moves[e.key]);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      choose(active);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
    } else if (e.key === 'Tab') {
      if (moved.current) choose(active);
    } else if (e.key.length === 1) {
      typeAhead(e.key);
    }
  };

  return (
    <div className="cform-select">
      <button
        type="button"
        id={id}
        name={name}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-activedescendant={open ? `${id}-option-${active}` : undefined}
        className={`${className} cform-select-button`}
        onClick={(e) => {
          // Safari doesn't focus a clicked button, and losing focus is what closes the list.
          e.currentTarget.focus();
          if (open) setOpen(false);
          else show();
        }}
        onKeyDown={onKeyDown}
        onBlur={() => setOpen(false)}
        {...aria}
      >
        <span className={selected === -1 ? 'cform-select-empty' : undefined}>
          {selected === -1 ? placeholder : labelOf(options[selected])}
        </span>
        <span className="cform-select-arrow" aria-hidden="true">♡</span>
      </button>
      {open && (
        // preventDefault keeps focus on the button, so its blur doesn't close the list mid-tap.
        <ul ref={listRef} id={`${id}-list`} role="listbox" aria-label="Options" className="cform-options" onMouseDown={(e) => e.preventDefault()}>
          {options.map((option, i) => (
            <li
              key={option.value}
              id={`${id}-option-${i}`}
              role="option"
              aria-selected={i === selected}
              className={i === active ? 'is-active' : undefined}
              onMouseMove={() => i !== active && setActive(i)}
              onClick={() => choose(i)}
            >
              {labelOf(option)}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
