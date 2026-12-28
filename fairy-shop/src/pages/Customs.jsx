import { motion } from 'framer-motion';
import { Sparkle } from '../components/Sparkle';
import { CustomsFormFields, CustomsThanks } from '../components/customs/CustomsFormFields';
import { useCustomsForm } from '../hooks/useCustomsForm';

// Opened from the Customs Form card on the Links page; it has no nav tab.
export const Customs = ({ currentTheme, onTabChange }) => {
  const form = useCustomsForm(currentTheme?.id);

  return (
    <motion.div
      className="w-full h-full flex flex-col items-center p-4 sm:p-6 lg:p-8 pb-24 lg:pb-12"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.6, ease: 'easeOut' }}
    >
      <h1
        className="font-kalnia text-2xl sm:text-3xl md:text-4xl mb-4 gradient-text text-center relative z-10"
        style={{ overflow: 'visible' }}
      >
        <Sparkle count={15} />
        ⋆｡‧˚ʚ♡ɞ˚‧｡⋆ customs ⋆｡‧˚ʚ♡ɞ˚‧｡⋆
      </h1>
      <p className="text-center mb-6 text-sm sm:text-base md:text-lg font-bonbon tracking-wider px-4" style={{ color: 'var(--text-primary)' }}>
        ♡ describe your design vision here! ♡
      </p>

      <div
        className="backdrop-blur-md w-full max-w-2xl rounded-3xl p-5 sm:p-8 shadow-xl"
        style={{ backgroundColor: currentTheme?.isDark ? 'rgba(42, 16, 53, 0.85)' : 'rgba(255, 255, 255, 0.8)' }}
      >
        {form.status === 'sent'
          ? <CustomsThanks currentTheme={currentTheme} onBack={() => onTabChange('links')} />
          : <CustomsFormFields form={form} currentTheme={currentTheme} onEditCreature={() => onTabChange('build')} />}
      </div>
    </motion.div>
  );
};
