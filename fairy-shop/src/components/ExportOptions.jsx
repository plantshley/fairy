import { motion } from 'framer-motion';
import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { fileNameFor, MAX_NAME_LENGTH } from '../utils/designFile';

const OPTIONS = [
  { id: 'transparent', label: 'Transparent' },
  { id: 'white', label: 'White background' },
  { id: 'black', label: 'Black background' },
];

// Checkerboard swatch for "transparent", solid swatches otherwise.
const swatchStyle = (id) => {
  if (id === 'transparent') {
    return {
      backgroundColor: '#ffffff',
      backgroundImage:
        'linear-gradient(45deg, #ccc 25%, transparent 25%), linear-gradient(-45deg, #ccc 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #ccc 75%), linear-gradient(-45deg, transparent 75%, #ccc 75%)',
      backgroundSize: '8px 8px',
      backgroundPosition: '0 0, 0 4px, 4px -4px, -4px 0',
    };
  }
  return { backgroundColor: id === 'black' ? '#000000' : '#ffffff' };
};

const OptionButtons = ({ onExport, name, onNameChange }) => (
  <div className="export-options space-y-1.5">
    <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
      Design name
      {/* 16px, because iPhones zoom in on anything smaller. */}
      <input
        type="text"
        className="mt-1 w-full py-1.5 px-3 rounded-xl text-base lg:text-sm"
        style={{ background: 'transparent', color: 'var(--text-primary)', borderColor: 'var(--accent-primary)' }}
        value={name}
        maxLength={MAX_NAME_LENGTH}
        placeholder={fileNameFor('')}
        autoComplete="off"
        spellCheck={false}
        onChange={(e) => onNameChange(e.target.value)}
      />
    </label>
    {OPTIONS.map((opt) => (
      <button
        key={opt.id}
        className="w-full py-1.5 px-3 rounded-xl text-sm font-medium soft-hover flex items-center gap-2"
        style={{ background: 'var(--bg-gradient-start)', color: 'var(--text-primary)' }}
        onClick={() => onExport(opt.id)}
      >
        <span
          aria-hidden="true"
          className="w-4 h-4 rounded border shrink-0"
          style={{ ...swatchStyle(opt.id), borderColor: 'rgba(0, 0, 0, 0.25)' }}
        />
        {opt.label}
      </button>
    ))}
    <button
      className="w-full py-1.5 px-3 rounded-xl text-sm font-medium soft-hover flex items-center gap-2"
      style={{ background: 'var(--bg-gradient-start)', color: 'var(--text-primary)' }}
      onClick={() => onExport('file')}
    >
      <span aria-hidden="true" className="w-4 shrink-0 text-center text-sm leading-none">📄</span>
      Save file (to edit later)
    </button>
  </div>
);

// Background choices for the PNG export, and the save file. `inline` renders under the desktop
// Export button; `modal` is the mobile popup opened from the quick actions.
export const ExportOptions = ({ onClose, variant = 'inline', theme, ...options }) => {
  if (variant === 'inline') return <OptionButtons {...options} />;
  return <ExportModal onClose={onClose} theme={theme} options={options} />;
};

// Portaled to <body> so it stacks above the fixed nav and theme buttons.
const ExportModal = ({ onClose, theme, options }) => {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const isDarkTheme = theme?.id === 'midnightVelvetMeadow';
  const pixel = theme?.layout === 'pixel';
  return createPortal(
    <motion.div
      className="lowercase-ui fixed inset-0 z-[60] bg-black/30 backdrop-blur-sm flex items-center justify-center px-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Export"
        className="themed-dialog w-full max-w-xs rounded-2xl p-4 shadow-2xl"
        style={{ backgroundColor: isDarkTheme ? 'rgba(42, 16, 53, 0.95)' : 'rgba(255, 255, 255, 0.95)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <p className={`${pixel ? 'font-mono text-lg' : 'text-sm font-medium'} mb-3 text-center`} style={{ color: 'var(--text-primary)' }}>
          Export
        </p>
        <OptionButtons {...options} />
        {/* Matches the cancel button in ThemedDialog. */}
        <button
          type="button"
          className={`mt-4 w-full ${pixel ? 'pxbtn' : 'soft-hover py-2 px-4 rounded-full font-bonbon text-base'}`}
          style={pixel
            ? { '--btn-bg': '#fff', '--btn-fg': 'var(--d-plum)' }
            : { background: isDarkTheme ? 'rgba(255, 255, 255, 0.15)' : 'rgba(0, 0, 0, 0.08)', color: 'var(--text-primary)' }}
          onClick={onClose}
        >
          Cancel
        </button>
      </div>
    </motion.div>,
    document.body
  );
};
