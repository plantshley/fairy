import { Sparkle } from './Sparkle';
import { TextReveal } from './TextReveal';

// Title and subtitle shared by the standard-theme pages, so they sit at the same
// size and position on each one.
export const PageHeader = ({ title, subtitle, className = 'mb-6' }) => (
  <>
    <h1 className="font-kalnia text-2xl sm:text-3xl md:text-4xl mb-4 text-center relative z-10">
      <Sparkle count={15} />
      <TextReveal text={title} gradient delay={150} />
    </h1>
    <p
      className={`text-center text-sm sm:text-base md:text-lg lg:text-xl font-bonbon tracking-wider px-4 ${className}`}
      style={{ color: 'var(--text-primary)' }}
    >
      <TextReveal text={subtitle} delay={450} />
    </p>
  </>
);
