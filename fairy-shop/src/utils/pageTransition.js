// Spread onto each standard page's root <motion.div>, along with the
// `page-enter` class. CSS plays the entrance so it stays smooth while the page
// is still mounting; framer-motion only fades the old page out.
export const pageExit = {
  exit: { opacity: 0 },
  transition: { duration: 0.25, ease: 'easeOut' },
};

// milkberry-moon's --ease-soft, for framer-motion.
export const EASE_SOFT = [0.22, 1, 0.36, 1];
