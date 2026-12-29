// Heading in the build page's panels, with a decoration character before the
// text, or on both sides of it when centered. n picks the character, so
// neighbors differ.
import { SingleDeco } from './SingleDeco';

export const PanelHeading = ({ as = 'h3', theme, n = 0, centered = false, className = '', children }) => {
  const Tag = as;
  return (
    <Tag className={`font-bonbon tracking-wider font-bold ${centered ? 'text-center' : 'text-left'} ${className}`} style={{ color: 'var(--text-primary)' }}>
      <SingleDeco theme={theme} n={n} />
      {children}
      {centered && <SingleDeco theme={theme} n={n} />}
    </Tag>
  );
};
