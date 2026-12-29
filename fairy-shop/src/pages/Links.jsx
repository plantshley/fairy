import { motion } from 'framer-motion';
import { PageHeader } from '../components/PageHeader';
import { LinkCard } from '../components/LinkCard';
import { links } from '../linksData';
import { pageExit } from '../utils/pageTransition';

export const Links = ({ currentTheme }) => {
  const decorations = currentTheme?.decorations || ['～ ♡', '⋆｡°✩', '｡ﾟ･ ✧', '･ﾟ･｡'];

  return (
    <motion.div
      className="page-enter w-full min-h-dvh flex flex-col items-center p-4 sm:p-6 lg:p-8 pb-20 lg:pb-8"
      {...pageExit}
    >
      <PageHeader title="⋆｡‧˚ʚ♡ɞ˚‧｡⋆ links ⋆｡‧˚ʚ♡ɞ˚‧｡⋆" subtitle="ʚ♡ɞ connect with me across the web ʚ♡ɞ" className="mb-8" />

      {/* Centered in the space under the title. */}
      <div className="my-auto w-full flex flex-col items-center">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 max-w-5xl w-full">
          {links.map((link, index) => (
            <LinkCard key={link.url ?? link.to} link={link} index={index} currentTheme={currentTheme} />
          ))}
        </div>

        <p
          className="fade-in mt-12 text-center text-base"
          style={{ color: 'var(--text-secondary)', '--d': '600ms' }}
        >
          {decorations.join(' ')}
        </p>
      </div>
    </motion.div>
  );
};
