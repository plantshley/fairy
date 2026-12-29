import { motion } from 'framer-motion';
import { PanelHeading } from '../PanelHeading';

export const EditTabContent = ({
  selectedId,
  isDrawing = false, // A drawing is selected, not a part.
  onFlip,
  onDuplicate,
  onBringForward,
  onSendBackward,
  onMoveToFront,
  onMoveToBack,
  onDelete,
  theme,
}) => {
  const isDarkTheme = theme?.id === 'midnightVelvetMeadow';

  const buttonStyle = {
    backgroundColor: isDarkTheme ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.05)',
    color: 'var(--text-primary)',
  };

  const deleteButtonStyle = {
    backgroundColor: isDarkTheme ? 'rgba(255, 100, 100, 0.3)' : 'rgba(255, 100, 100, 0.2)',
    color: isDarkTheme ? '#ff9999' : '#cc0000',
  };

  const actions = [
    { id: 'flip', label: 'Flip Horizontal', icon: '↔️', onClick: onFlip },
    { id: 'duplicate', label: 'Duplicate', icon: '📋', onClick: onDuplicate },
    { id: 'bringForward', label: 'Bring Forward', icon: '⬆', onClick: onBringForward },
    { id: 'sendBackward', label: 'Send Backward', icon: '⬇', onClick: onSendBackward },
    { id: 'toFront', label: 'Bring to Front', icon: '⏫', onClick: onMoveToFront },
    { id: 'toBack', label: 'Send to Back', icon: '⏬', onClick: onMoveToBack },
  ];

  if (!selectedId) {
    return (
      <div className="pb-4 flex flex-col items-center justify-center py-8">
        <p
          className="text-center font-bonbon text-lg"
          style={{ color: 'var(--text-secondary)' }}
        >
          Nothing selected
        </p>
        <p
          className="text-center text-sm mt-2"
          style={{ color: 'var(--text-secondary)' }}
        >
          Tap an object or drawing on the canvas to edit it
        </p>
      </div>
    );
  }

  return (
    <div className="pb-4">
      <PanelHeading centered theme={theme} className="text-lg sm:text-xl md:text-2xl mb-3">{isDrawing ? 'Edit Drawing' : 'Edit Object'}</PanelHeading>

      {/* Action buttons in 2-column grid */}
      <div className="grid grid-cols-2 gap-1.5 mb-1.5">
        {actions.map((action) => (
          <motion.button
            key={action.id}
            className="py-1.5 px-2 rounded-xl text-xs sm:text-sm md:text-base flex items-center gap-1.5 soft-hover justify-center"
            style={buttonStyle}
            onClick={action.onClick}
            whileTap={{ scale: 0.98 }}
          >
            <span className="text-sm sm:text-base md:text-lg">{action.icon}</span>
            <span>{action.label}</span>
          </motion.button>
        ))}
      </div>

      {/* Delete button - full width below */}
      <motion.button
        className="w-full py-1.5 px-2 rounded-xl text-xs sm:text-sm md:text-base flex items-center gap-1.5 soft-hover justify-center"
        style={deleteButtonStyle}
        onClick={onDelete}
        whileTap={{ scale: 0.98 }}
      >
        <span className="text-sm sm:text-base md:text-lg">🗑️</span>
        <span>{isDrawing ? 'Delete Drawing' : 'Delete Object'}</span>
      </motion.button>

      <p className="text-center text-xs mt-2" style={{ color: 'var(--text-secondary)' }}>
        tap the same spot again to pick what’s behind it
      </p>
    </div>
  );
};
