import { ColorPicker } from '../ColorPicker';
import { PanelHeading } from '../PanelHeading';

export const ColorsTabContent = ({
  selectedBody,
  selectedPart,
  selectedDrawing,
  drawingRows = [], // The colors in the selected drawing.
  currentColor, // For the next part.
  drawingColor, // For the pen and fill.
  onBodyColorChange,
  onBodyOutlineColorChange,
  onObjectColorChange,
  onObjectOutlineColorChange,
  onDrawingColorChange,
  onDrawingRowChange,
  recentColors,
  theme,
}) => {
  const isDarkTheme = theme?.id === 'midnightVelvetMeadow';
  const hasBody = !!selectedBody;

  const colorRowStyle = {
    backgroundColor: isDarkTheme ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.03)',
  };

  const disabledStyle = {
    opacity: 0.4,
    pointerEvents: 'none',
  };

  return (
    <div className="pb-4">
      <PanelHeading centered theme={theme} className="text-lg sm:text-xl md:text-2xl mb-3">Colors</PanelHeading>

      <div className="grid grid-cols-2 gap-2">
        {/* Body Color */}
        <div
          className="p-2 rounded-xl"
          style={{
            ...colorRowStyle,
            ...(hasBody ? {} : disabledStyle),
          }}
        >
          <div className="flex flex-col items-center space-y-1">
            <span className="text-xs sm:text-sm md:text-base font-medium text-center" style={{ color: 'var(--text-secondary)' }}>
              Body Color
            </span>
            <ColorPicker
              recentColors={recentColors}
              color={selectedBody?.color || '#ff69b4'}
              onChange={onBodyColorChange}
            />
          </div>
          {!hasBody && (
            <p className="text-[10px] mt-1 text-center" style={{ color: 'var(--text-secondary)' }}>
              Select a body type first
            </p>
          )}
        </div>

        {/* Body Outline Color */}
        <div
          className="p-2 rounded-xl"
          style={{
            ...colorRowStyle,
            ...(hasBody ? {} : disabledStyle),
          }}
        >
          <div className="flex flex-col items-center space-y-1">
            <span className="text-xs sm:text-sm md:text-base font-medium text-center" style={{ color: 'var(--text-secondary)' }}>
              Body Outline
            </span>
            <ColorPicker
              recentColors={recentColors}
              color={selectedBody?.outlineColor || '#000000'}
              onChange={onBodyOutlineColorChange}
            />
          </div>
          {!hasBody && (
            <p className="text-[10px] mt-1 text-center" style={{ color: 'var(--text-secondary)' }}>
              Select a body type first
            </p>
          )}
        </div>

        {selectedDrawing ? (
          <div className="p-2 rounded-xl col-span-2" style={colorRowStyle}>
            <span className="text-xs sm:text-sm md:text-base font-medium block text-center mb-1" style={{ color: 'var(--text-secondary)' }}>
              colors in this drawing
            </span>
            <div className="flex flex-wrap justify-center gap-x-4 gap-y-2">
              {drawingRows.map((color, i) => (
                <ColorPicker
                  recentColors={recentColors}
                  key={i}
                  color={color}
                  onChange={(newColor) => onDrawingRowChange(color, newColor)}
                  label={`color ${i + 1}`}
                />
              ))}
            </div>
          </div>
        ) : (
          <>
            {/* Object Color: the selected part, and the next one added */}
            <div className="p-2 rounded-xl" style={colorRowStyle}>
              <div className="flex flex-col items-center space-y-1">
                <span className="text-xs sm:text-sm md:text-base font-medium text-center" style={{ color: 'var(--text-secondary)' }}>
                  Object Color
                </span>
                <ColorPicker
                  recentColors={recentColors}
                  color={selectedPart?.color || currentColor}
                  onChange={onObjectColorChange}
                />
              </div>
            </div>

            {/* Object Outline Color */}
            <div
              className="p-2 rounded-xl"
              style={{
                ...colorRowStyle,
                ...(selectedPart ? {} : disabledStyle),
              }}
            >
              <div className="flex flex-col items-center space-y-1">
                <span className="text-xs sm:text-sm md:text-base font-medium text-center" style={{ color: 'var(--text-secondary)' }}>
                  Object Outline
                </span>
                <ColorPicker
                  recentColors={recentColors}
                  color={selectedPart?.outlineColor || '#000000'}
                  onChange={onObjectOutlineColorChange}
                />
              </div>
            </div>
          </>
        )}

        {/* Drawing Color: the pen and fill */}
        <div className="p-2 rounded-xl col-span-2" style={colorRowStyle}>
          <div className="flex flex-col items-center space-y-1">
            <span className="text-xs sm:text-sm md:text-base font-medium text-center" style={{ color: 'var(--text-secondary)' }}>
              Drawing Color
            </span>
            <ColorPicker
              recentColors={recentColors}
              color={drawingColor}
              onChange={onDrawingColorChange}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
