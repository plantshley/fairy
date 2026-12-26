// Button with the Links page's hover effect: star particles on standard themes,
// or the pixel shimmer on the pixel theme.
import { useState } from 'react';
import { HoverSparkles } from '../HoverSparkles';
import '../pixel/pixelCanvas';

const PIXEL_SHIMMER = '#ff9f45,#ffd166,#ff85c8,#c08aff,#ffe85c';

export const SparkleButton = ({ currentTheme, sparkleId, className, children, ...props }) => {
  const [hovering, setHovering] = useState(false);
  const active = hovering && !props.disabled;
  return (
    <div
      className="cform-sparkle relative group"
      onMouseEnter={() => setHovering(true)}
      onMouseLeave={() => setHovering(false)}
    >
      <HoverSparkles currentTheme={currentTheme} index={0} isHovering={active} idKey={sparkleId} />
      <button className={className} {...props}>
        {currentTheme?.layout === 'pixel' && (
          <pixel-canvas class="pixel-deco cform-shimmer" data-colors={PIXEL_SHIMMER} data-gap="6" data-speed="35" />
        )}
        <span className="relative">{children}</span>
      </button>
    </div>
  );
};
