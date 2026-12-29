import { motion, AnimatePresence } from 'framer-motion';
import { useState } from 'react';
import { PanelHeading } from '../PanelHeading';

const CollapsibleSection = ({ title, parts, isCollapsed, onToggle, onAddObject, isDarkTheme, theme, n }) => {
  return (
    <div className="mb-4">
      <button
        className="w-full flex items-center justify-between mb-2 py-2 px-3 rounded-xl transition-all"
        style={{
          backgroundColor: isDarkTheme ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.05)',
        }}
        onClick={onToggle}
      >
        <PanelHeading as="span" theme={theme} n={n} className="text-base sm:text-lg md:text-xl">{title}</PanelHeading>
        <span
          className="text-sm transition-transform"
          style={{
            color: 'var(--text-secondary)',
            transform: isCollapsed ? 'rotate(0deg)' : 'rotate(90deg)',
          }}
        >
          ▶
        </span>
      </button>

      <AnimatePresence>
        {!isCollapsed && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="grid grid-cols-5 sm:grid-cols-7 md:grid-cols-9 gap-1.5 pb-2">
              {parts.map((part) => (
                <motion.button
                  key={part.id}
                  className="p-1 soft-hover rounded-xl shadow-sm aspect-square flex items-center justify-center"
                  style={{
                    backgroundColor: isDarkTheme ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.05)',
                  }}
                  onClick={() => onAddObject(part)}
                  whileTap={{ scale: 0.9 }}
                  title={`add ${part.name.toLowerCase()}`}
                >
                  <img
                    src={part.previewPath}
                    alt={part.name}
                    className="w-full h-full object-contain"
                    draggable={false}
                  />
                </motion.button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export const BodyPartsTabContent = ({ parts, onAddObject, theme }) => {
  const isDarkTheme = theme?.id === 'midnightVelvetMeadow';

  // Local state for collapsible sections - collapsed by default
  const [collapsedSections, setCollapsedSections] = useState({
    limbs: true,
    accessories: true,
    earsWingsTails: true,
  });

  const toggleSection = (section) => {
    setCollapsedSections((prev) => ({
      ...prev,
      [section]: !prev[section],
    }));
  };

  const limbsParts = parts?.limbs || [];
  const accessoriesParts = parts?.accessories || [];
  const earsWingsTailsParts = parts?.earsWingsTails || [];

  return (
    <div className="pb-4">
      <PanelHeading centered theme={theme} className="text-lg sm:text-xl md:text-2xl mb-3">Body Parts</PanelHeading>

      <CollapsibleSection
        title="Limbs"
        parts={limbsParts}
        isCollapsed={collapsedSections.limbs}
        onToggle={() => toggleSection('limbs')}
        onAddObject={onAddObject}
        isDarkTheme={isDarkTheme}
        theme={theme}
        n={1}
      />

      <CollapsibleSection
        title="Accessories"
        parts={accessoriesParts}
        isCollapsed={collapsedSections.accessories}
        onToggle={() => toggleSection('accessories')}
        onAddObject={onAddObject}
        isDarkTheme={isDarkTheme}
        theme={theme}
        n={2}
      />

      <CollapsibleSection
        title="Ears, Wings & Tails"
        parts={earsWingsTailsParts}
        isCollapsed={collapsedSections.earsWingsTails}
        onToggle={() => toggleSection('earsWingsTails')}
        onAddObject={onAddObject}
        isDarkTheme={isDarkTheme}
        theme={theme}
        n={3}
      />
    </div>
  );
};
