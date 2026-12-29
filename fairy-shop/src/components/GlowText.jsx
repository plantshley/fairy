// Text for a .text-glow button that has emojis in it. The glow would make a
// blurry box of light around each emoji, so they're left out of it.
const EMOJI = /((?![0-9#*©®])\p{Emoji}[\p{Emoji_Modifier}\uFE0F]?(?:\u200D\p{Emoji}\uFE0F?)*)/u;

export const GlowText = ({ children }) =>
  // Splitting on a captured group puts the emojis at the odd indexes.
  children.split(EMOJI).map((part, i) => (i % 2 ? <span key={i} style={{ textShadow: 'none' }}>{part}</span> : part));
