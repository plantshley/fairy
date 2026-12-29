// Heading in the build page's panels, with one of the theme's own decoration
// characters before the text, or on both sides of it when centered. n picks the
// character, so neighbors differ.
const SINGLE = /[♡★☆✦✧✩❈✪✿]/gu;

export const PanelHeading = ({ as = 'h3', theme, n = 0, centered = false, className = '', children }) => {
  const Tag = as;
  const characters = [...new Set(theme?.decorations?.join('').match(SINGLE) ?? ['♡'])];
  const deco = <span className="panel-deco" aria-hidden="true">{characters[n % characters.length]}</span>;
  return (
    <Tag className={`font-bonbon tracking-wider font-bold ${centered ? 'text-center' : 'text-left'} ${className}`} style={{ color: 'var(--text-primary)' }}>
      {deco}
      {children}
      {centered && deco}
    </Tag>
  );
};
