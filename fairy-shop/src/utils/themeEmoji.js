// One of the theme's own emojis, for buttons. Skips ✨, which most themes have, and
// plain characters such as ✦.
const EMOJI = /\p{Emoji_Presentation}|\uFE0F/u;

export const themeEmoji = (theme) => theme?.emojis?.find((emoji) => emoji !== '✨' && EMOJI.test(emoji)) ?? '💾';
