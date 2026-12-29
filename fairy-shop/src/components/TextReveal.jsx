// Text that fades in one letter at a time, ported from the milkberry-moon theme.
// Screen readers get one plain copy; the letter spans are hidden from them.
// Remount it (change its `key`) to play it again.
const LETTER_STEP_MS = 55;
const MAX_SPREAD_MS = 1500; // Long lines tighten the gap so they finish on time.

const segmenter = typeof Intl !== 'undefined' && Intl.Segmenter
  ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
  : null;
// The halfwidth marks in decorations like ✧ﾟ count as part of the character
// before them, but no font draws the pair, so they get their own span.
const graphemes = (text) => (segmenter
  ? Array.from(segmenter.segment(text), (part) => part.segment.split(/(?=[ﾞﾟ])/)).flat()
  : Array.from(text));

const mix = (fraction) =>
  `color-mix(in srgb, var(--gradient-secondary) ${(fraction * 100).toFixed(1)}%, var(--gradient-primary))`;

// `gradient` paints the theme's title gradient. Each letter carries its own
// slice, because a parent's background-clip: text ignores a fading child.
export const TextReveal = ({ text, gradient = false, delay = 0 }) => {
  const parts = text.split(/(\s+)/).filter(Boolean).map((part) => (part.trim() ? graphemes(part) : part));
  const total = parts.reduce((sum, part) => sum + (Array.isArray(part) ? part.length : 0), 0);
  const step = Math.min(LETTER_STEP_MS, MAX_SPREAD_MS / total);
  // How many letters come before each part.
  const starts = parts.map((_, i) =>
    parts.slice(0, i).reduce((sum, part) => sum + (Array.isArray(part) ? part.length : 0), 0));

  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {parts.map((part, p) => {
          if (!Array.isArray(part)) return part;
          return (
            // Words stay whole so a line never breaks mid-word. Not inline-block:
            // Chrome then draws words like ✧ﾟ･ as empty boxes.
            <span key={p} className="whitespace-nowrap">
              {part.map((letter, l) => {
                const i = starts[p] + l;
                return (
                  <span
                    key={l}
                    className={`reveal-letter${gradient ? ' reveal-letter--gradient' : ''}`}
                    style={{
                      animationDelay: `${Math.round(delay + i * step)}ms`,
                      ...(gradient && { '--from': mix(i / total), '--to': mix((i + 1) / total) }),
                    }}
                  >
                    {letter}
                  </span>
                );
              })}
            </span>
          );
        })}
      </span>
    </>
  );
};
