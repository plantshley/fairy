import { motion } from 'framer-motion';
import { themeEmoji } from '../../utils/themeEmoji';

export const MobileQuickActions = ({
  onExport,
  onSave,
  onRequest,
  fromForm = false, // They came from the customs form, so Request goes back to it.
  onContest,
  capturing = null, // 'request' or 'contest' while its picture is being made.
  onUndo,
  onRedo,
  onClear,
  canUndo = false,
  canRedo = false,
  theme,
}) => {
  const isDarkTheme = theme?.id === 'midnightVelvetMeadow';

  const actions = [
    { id: 'export', icon: '📥', label: 'Export', onClick: onExport },
    { id: 'save', icon: themeEmoji(theme), label: 'Save', onClick: onSave },
    fromForm
      ? { id: 'request', icon: '💐', label: 'To form', title: 'Save & return to form', onClick: onRequest }
      : { id: 'request', icon: '💐', label: 'Custom', title: 'Request as a custom', onClick: onRequest },
    // Only passed while the contest is open.
    ...(onContest ? [{ id: 'contest', icon: '🏆', label: 'Contest', onClick: onContest }] : []),
    { id: 'undo', icon: '↩️', label: 'Undo', onClick: onUndo, disabled: !canUndo },
    { id: 'redo', icon: '↪️', label: 'Redo', onClick: onRedo, disabled: !canRedo },
    { id: 'clear', icon: '🗑️', label: 'Clear', onClick: onClear },
  ].map((action) => (capturing && ['request', 'contest'].includes(action.id)
    ? { ...action, disabled: true, label: capturing === action.id ? 'Wait…' : action.label }
    : action));

  return (
    <div
      className="flex justify-around items-center gap-0.5 py-0.5 px-1 border-b"
      style={{
        borderColor: isDarkTheme ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)',
      }}
    >
      {actions.map((action) => (
        <motion.button
          key={action.id}
          title={(action.title ?? action.label).toLowerCase()}
          className="p-0.5 flex flex-col items-center justify-center"
          style={{
            opacity: action.disabled ? 0.3 : 1,
            background: 'transparent',
          }}
          onClick={action.onClick}
          disabled={action.disabled}
          whileTap={{ scale: 0.9 }}
        >
          <span className="text-sm" style={{ color: 'var(--accent-primary)' }}>{action.icon}</span>
          <span className="text-[8px]" style={{ color: 'var(--text-secondary)' }}>
            {action.label}
          </span>
        </motion.button>
      ))}
    </div>
  );
};
