import { useState } from 'react';
import { PanelHeading } from '../PanelHeading';
import { FACE_COLLAPSED, FACE_SECTIONS } from '../../utils/faceSections';
import { CollapsibleSection } from './CollapsibleSection';

export const FaceTabContent = ({ parts, onAddObject, theme }) => {
  const isDarkTheme = theme?.id === 'midnightVelvetMeadow';
  const [collapsedSections, setCollapsedSections] = useState(FACE_COLLAPSED);

  return (
    <div className="pb-4">
      <PanelHeading centered theme={theme} className="text-lg sm:text-xl md:text-2xl mb-3">Facial Features</PanelHeading>

      {FACE_SECTIONS.map(({ key, title }, i) => (
        <CollapsibleSection
          key={key}
          title={title}
          parts={parts[key]}
          isCollapsed={collapsedSections[key]}
          onToggle={() => setCollapsedSections((prev) => ({ ...prev, [key]: !prev[key] }))}
          onAddObject={onAddObject}
          isDarkTheme={isDarkTheme}
          theme={theme}
          n={i + 1}
        />
      ))}
    </div>
  );
};
