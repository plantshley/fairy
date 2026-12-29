import { useEffect, useRef, useState } from 'react';

// One shared element, so React skips it when the stars around it change. It spins
// with CSS: SVG's own animation tags run on the main thread and slow every other
// animation on the page.
const STAR = (
  <svg
    className="title-sparkle"
    width="35"
    height="35"
    viewBox="0 0 35 35"
    xmlns="http://www.w3.org/2000/svg"
  >
    <defs>
      <radialGradient id="SVGID_2" cx="16.8125" cy="17.9375" r="10" gradientUnits="userSpaceOnUse">
        <stop offset="0" style={{ stopColor: '#FFFFFF' }} />
        <stop offset="1" style={{ stopColor: '#FFFFFF', stopOpacity: 0 }} />
      </radialGradient>
      <radialGradient id="SVGID_1" cx="16.8125" cy="17.9375" r="5.9121" gradientUnits="userSpaceOnUse">
        <stop offset="0" style={{ stopColor: '#FFFFFF' }} />
        <stop offset="1" style={{ stopColor: '#FFFFFF', stopOpacity: 0 }} />
      </radialGradient>
      <radialGradient id="SVGID_3" cx="16.8125" cy="17.9375" r="10" gradientUnits="userSpaceOnUse">
        <stop offset="0" style={{ stopColor: '#FFFFFF' }} />
        <stop offset="1" style={{ stopColor: '#FFFFFF', stopOpacity: 0 }} />
      </radialGradient>
    </defs>
    <g>
      <circle fill="url(#SVGID_2)" opacity="0.5" cx="16.812" cy="17.938" r="10" />
      <circle fill="url(#SVGID_1)" cx="16.812" cy="17.938" r="5.912" />
      <path fill="url(#SVGID_2)" d="M32.487,17.938C14.2,16.495,15.37,15.325,16.812,33.612c1.442-18.287,2.612-17.117-15.675-15.675c18.287,1.443,17.117,2.612,15.675-15.675C15.37,20.55,14.2,19.381,32.487,17.938z" />
      <path fill="url(#SVGID_3)" d="M21.684,13.85c-4.293,3.975-4.322,4.3-0.783,8.959c-3.975-4.293-4.3-4.321-8.959-0.783c4.293-3.975,4.322-4.3,0.784-8.959C16.699,17.359,17.024,17.388,21.684,13.85z" />
    </g>
  </svg>
);

export const Sparkle = ({ count = 31 }) => {
  const containerRef = useRef(null);
  const [sparkles, setSparkles] = useState([]);
  const counterRef = useRef(0);
  const intervalRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current) return;

    // Get container bounds
    const rect = containerRef.current.getBoundingClientRect();
    const x1 = -17;
    const y1 = -17;
    const x2 = rect.width + 17;
    const y2 = rect.height + 17;

    // Initialize sparkles array
    const initialSparkles = Array.from({ length: count }, (_, i) => ({
      id: i,
      x: 0,
      y: 0,
      visible: false,
      scale: 1,
    }));
    setSparkles(initialSparkles);

    // Animation function
    const addSparkle = () => {
      const currentCounter = counterRef.current;

      setSparkles(prev => {
        const newSparkles = [...prev];
        const sparkle = newSparkles[currentCounter];
        // With motion reduced, each star stays where it first appears.
        if (sparkle?.visible && document.body.classList.contains('reduce-motion')) return prev;

        if (sparkle) {
          // Random position within bounds
          const randomX = Math.floor(Math.random() * (x2 - x1)) + x1;
          const randomY = Math.floor(Math.random() * (y2 - y1)) + y1;

          // Random scale variant
          const scaleVariant = Math.floor(Math.random() * 3);
          let scale = 1;
          if (scaleVariant === 1) scale = 0.7;
          else if (scaleVariant === 2) scale = 0.6;

          newSparkles[currentCounter] = {
            ...sparkle,
            x: randomX,
            y: randomY,
            visible: true,
            scale,
            // A new key per appearance, so the spin and fade play again.
            run: (sparkle.run || 0) + 1,
          };
        }

        return newSparkles;
      });

      // Increment counter and loop back
      counterRef.current = currentCounter >= 30 ? 0 : currentCounter + 1;
    };

    // Start animation loop
    intervalRef.current = setInterval(addSparkle, 300);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [count]);

  return (
    <div ref={containerRef} className="absolute inset-0 pointer-events-none -z-10" style={{ overflow: 'visible' }}>
      {sparkles.map((sparkle) => (
        sparkle.visible && (
          <div
            key={`${sparkle.id}-${sparkle.run}`}
            style={{
              position: 'absolute',
              left: `${sparkle.x}px`,
              top: `${sparkle.y}px`,
              transform: `scale(${sparkle.scale})`,
              width: '35px',
              height: '35px',
              opacity: 0.9,
            }}
          >
            {STAR}
          </div>
        )
      ))}
    </div>
  );
};
