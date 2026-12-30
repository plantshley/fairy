import { motion, AnimatePresence } from 'framer-motion';
import { PanelHeading } from '../PanelHeading';

export const CollapsibleSection = ({ title, parts, isCollapsed, onToggle, onAddObject, isDarkTheme, theme, n }) => {
  return (
    <div className="mb-4">
      <button
        className="w-full flex items-center justify-between mb-2 py-2 px-3 rounded-xl transition-all"
        style={{
          backgroundColor: isDarkTheme ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.05)',
        }}
        onClick={onToggle}
        aria-expanded={!isCollapsed}
      >
        <PanelHeading as="span" theme={theme} n={n} className="text-base sm:text-lg md:text-xl">{title}</PanelHeading>
        <span
          aria-hidden="true"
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
