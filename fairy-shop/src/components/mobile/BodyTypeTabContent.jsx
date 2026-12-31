import { motion } from 'framer-motion';
import { PanelHeading } from '../PanelHeading';

export const BodyTypeTabContent = ({
  bodyTypes,
  selectedBody,
  bodySizeMultiplier,
  onBodySelect,
  onSizeChange,
  onHistorySave,
  onUpload,
  theme,
}) => {
  const isDarkTheme = theme?.id === 'midnightVelvetMeadow';
  const buttonColor = isDarkTheme ? 'rgba(42, 16, 53, 0.8)' : 'rgba(255, 255, 255, 0.8)';

  return (
    <div className="space-y-4">
      <PanelHeading centered theme={theme} className="text-lg sm:text-xl md:text-2xl">Choose Your Body</PanelHeading>

      {/* Body Size Slider - always visible */}
      <div className="space-y-2 px-2" style={{ opacity: selectedBody ? 1 : 0.5 }}>
        <label
          className="text-sm font-medium block text-center"
          style={{ color: 'var(--text-secondary)' }}
        >
          Body Size: {Math.round((bodySizeMultiplier || 0.5) * 100)}%
        </label>
        <input
          type="range"
          min="0"
          max="2"
          step="0.01"
          value={bodySizeMultiplier || 0.5}
          onMouseDown={selectedBody ? onHistorySave : undefined}
          onTouchStart={selectedBody ? onHistorySave : undefined}
          onChange={(e) => selectedBody && onSizeChange(parseFloat(e.target.value))}
          disabled={!selectedBody}
          className="w-full brush-slider"
          style={{
            '--slider-color': 'var(--accent-primary)',
          }}
        />
      </div>

      {/* Body Type Grid */}
      <div className="grid grid-cols-6 sm:grid-cols-4 md:grid-cols-5 gap-1">
        {bodyTypes.map((body) => (
          <button
            key={body.id}
            className={`p-1 rounded-lg transition-all shadow-md flex items-center justify-center ${
              // The wide one shares its row with the upload button, except at 5 across.
              body.wide
                ? 'col-span-3 sm:col-span-2 md:col-span-1 gap-2 md:gap-0 md:flex-col md:aspect-square'
                : 'col-span-2 sm:col-span-1 flex-col aspect-square'
            } ${
              selectedBody?.id === body.id
                ? body.wide ? 'ring-2 ring-inset' : 'ring-2 ring-offset-1 scale-105'
                : 'active:scale-95'
            }`}
            style={{
              '--tw-ring-color': theme?.colors?.accentPrimary || '#ff9dda',
              '--tw-ring-offset-color': isDarkTheme
                ? 'rgba(42, 16, 53, 1)'
                : 'rgba(255, 255, 255, 1)',
              backgroundColor: buttonColor,
            }}
            onClick={() => onBodySelect(body)}
          >
            <div className={`text-2xl sm:text-3xl ${body.wide ? 'md:mb-0.5' : 'mb-0.5'}`}>{body.emoji}</div>
            <div
              className="text-[10px] sm:text-xs md:text-sm font-semibold leading-tight text-center"
              style={{ color: 'var(--text-primary)' }}
            >
              {body.name}
            </div>
          </button>
        ))}
        <button
          type="button"
          className="col-span-3 sm:col-span-1 md:col-span-full p-1 md:py-2 rounded-lg transition-all shadow-md flex items-center justify-center gap-2 active:scale-95"
          style={{ backgroundColor: buttonColor }}
          onClick={onUpload}
        >
          <span className="text-2xl sm:text-3xl" aria-hidden="true">📂</span>
          <span className="text-[10px] sm:text-xs md:text-sm font-semibold leading-tight text-center" style={{ color: 'var(--text-primary)' }}>
            Upload save file
          </span>
        </button>
      </div>
    </div>
  );
};
