import { useState } from 'react';
import { PanelHeading } from '../PanelHeading';
import { CollapsibleSection } from './CollapsibleSection';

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
