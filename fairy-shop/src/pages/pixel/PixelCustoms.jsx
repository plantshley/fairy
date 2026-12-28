// Pixel-theme customs form. Same form as pages/Customs.jsx; only the chrome differs.
import { motion } from 'framer-motion';
import { NavBar, Divider, PxWindow } from '../../components/pixel/PixelKit';
import { pixelPageTransition, pixelItem, pixelTitle } from '../../components/pixel/pageTransition';
import { px } from '../../components/pixel/asset';
import { CustomsFormFields, CustomsThanks } from '../../components/customs/CustomsFormFields';
import { useCustomsForm } from '../../hooks/useCustomsForm';

const ACCENT = 'var(--d-plum)';

export function PixelCustoms({ currentTheme, activeTab, onTabChange, onOpenAccessibility }) {
  const form = useCustomsForm(currentTheme?.id);

  return (
    <>
      {/* Fixed to the screen: "cover" on the page itself would stretch the scene
          over the whole form, which is several screens tall. Fades without the
          usual slide, since a transform on a parent would unfix it. */}
      <motion.div
        className="pixel-scene fixed inset-0 pointer-events-none"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={pixelPageTransition.transition}
        style={{
          backgroundImage: `url(${px('scenes/scene-links.gif')})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          imageRendering: 'pixelated',
        }}
      />
      <motion.div className="relative w-full min-h-dvh overflow-hidden" {...pixelPageTransition}>
        <div className="relative z-[2] px-4 pt-6 pb-24 sm:px-10 lg:px-20">
          <NavBar accent={ACCENT} active={activeTab} onTabChange={onTabChange} onOpenAccessibility={onOpenAccessibility} />

          <motion.div className="text-center my-6" {...pixelTitle(0.05)}>
            <h1 className="deco-title deco-title--d deco-title--d-yellow font-rainy whitespace-nowrap" style={{ fontSize: 'clamp(26px, 8vw, 80px)' }}>
              ✦ customs ✦
            </h1>
          </motion.div>

          <motion.div {...pixelItem(0.12)}>
            <Divider src="hibiscus.gif" height={40} style={{ margin: '0 0 18px' }} />
          </motion.div>

          <motion.div className="max-w-2xl mx-auto" {...pixelItem(0.18)}>
            <PxWindow title="♡ describe your design vision here! ♡" border={ACCENT} close={false} bodyStyle={{ padding: 20, imageRendering: 'auto' }}>
              {form.status === 'sent'
                ? <CustomsThanks currentTheme={currentTheme} onBack={() => onTabChange('links')} />
                : <CustomsFormFields form={form} currentTheme={currentTheme} onEditCreature={() => onTabChange('build')} />}
            </PxWindow>
          </motion.div>
        </div>
      </motion.div>
    </>
  );
}
