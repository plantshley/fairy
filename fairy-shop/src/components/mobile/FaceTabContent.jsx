import { motion } from 'framer-motion';
import { PanelHeading } from '../PanelHeading';

export const FaceTabContent = ({ parts, onAddObject, theme }) => {
  const isDarkTheme = theme?.id === 'midnightVelvetMeadow';

  // parts.eyes contains all facial features (54 items)
  const facialParts = parts?.eyes || [];

  return (
    <div className="pb-4">
      <PanelHeading centered theme={theme} className="text-lg sm:text-xl md:text-2xl mb-3">Facial Features</PanelHeading>

      <div className="grid grid-cols-5 sm:grid-cols-7 md:grid-cols-9 gap-1.5">
        {facialParts.map((part) => (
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
    </div>
  );
};
