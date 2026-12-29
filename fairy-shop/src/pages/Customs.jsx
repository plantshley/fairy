import { motion } from 'framer-motion';
import { PageHeader } from '../components/PageHeader';
import { CustomsFormFields, CustomsThanks } from '../components/customs/CustomsFormFields';
import { useCustomsForm } from '../hooks/useCustomsForm';
import { pageExit } from '../utils/pageTransition';

// Opened from the Customs Form card on the Links page; it has no nav tab.
export const Customs = ({ currentTheme, onTabChange }) => {
  const form = useCustomsForm(currentTheme?.id);

  return (
    <motion.div
      className="page-enter w-full min-h-dvh flex flex-col items-center p-4 sm:p-6 lg:p-8 pb-24 lg:pb-12"
      {...pageExit}
    >
      <PageHeader title="⋆｡‧˚ʚ♡ɞ˚‧｡⋆ customs ⋆｡‧˚ʚ♡ɞ˚‧｡⋆" subtitle="♡ describe your design vision here! ♡" />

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
