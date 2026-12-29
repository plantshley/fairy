// One of the theme's own decoration characters, for before or after a heading or
// button text. n picks the character.
const SINGLE = /[♡★☆✦✧✩❈✪✿]/gu;

export const SingleDeco = ({ theme, n = 0 }) => {
  const characters = [...new Set(theme?.decorations?.join('').match(SINGLE) ?? ['♡'])];
  return <span className="single-deco" aria-hidden="true">{characters[n % characters.length]}</span>;
};
