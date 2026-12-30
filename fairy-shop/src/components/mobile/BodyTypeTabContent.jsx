import { motion } from 'framer-motion';
import { PanelHeading } from '../PanelHeading';

export const BodyTypeTabContent = ({
  bodyTypes,
  selectedBody,
  bodySizeMultiplier,
  onBodySelect,
  onSizeChange,
  onHistorySave,
  theme,
}) => {
  const isDarkTheme = theme?.id === 'midnightVelvetMeadow';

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
      <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-1">
        {bodyTypes.map((body) => (
          <button
            key={body.id}
            className={`p-1 rounded-lg transition-all shadow-md flex items-center justify-center ${
              // The last row has room for three at 4 across, and one at 5 across.
              body.wide
                ? 'col-span-full sm:col-span-3 md:col-span-1 gap-2 md:gap-0 md:flex-col md:aspect-square'
                : 'flex-col aspect-square'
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
              backgroundColor: isDarkTheme
                ? 'rgba(42, 16, 53, 0.8)'
                : 'rgba(255, 255, 255, 0.8)',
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
      </div>
    </div>
  );
};
