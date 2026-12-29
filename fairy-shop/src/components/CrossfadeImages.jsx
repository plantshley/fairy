// Stacks every image of one piece and crossfades to `images[index]`. All of them
// stay mounted, and a new one only fades in once it has loaded, so there is
// nothing to decode or pop in mid-fade. The parent must be positioned.
import { useState } from 'react';
import { getAssetPath } from '../utils/assetPath';

const FADE_MS = 1200;
const ENTER_MS = 1500;

// Set `opaque` for photos that fill the frame: the old one stays put underneath
// while the new one fades in, so the background never shows through.
// `enterDelay` (ms) holds back the very first image, to stagger a grid.
export function CrossfadeImages({ images, index = 0, alt = '', className = '', opaque = false, loading, enterDelay = 0 }) {
  const [loaded, setLoaded] = useState(() => new Set());
  const [shown, setShown] = useState(null);
  const [failed, setFailed] = useState(() => new Set());
  // A photo that won't load is skipped for one that will.
  const wanted = failed.has(images[index]) ? images.find((src) => !failed.has(src)) : images[index];
  const [entering, setEntering] = useState(true);
  if (wanted && wanted !== shown && loaded.has(wanted)) {
    if (shown) setEntering(false);
    setShown(wanted);
  }

  const markLoaded = async (img, src) => {
    // Decode first, so the fade doesn't stutter on a large file.
    await img.decode().catch(() => {});
    // A cached image can load before the browser has drawn it hidden, and then it
    // snaps in. Reading the style makes sure the fade has a start to run from.
    void getComputedStyle(img).opacity;
    setLoaded((prev) => new Set(prev).add(src));
  };

  return images.map((src) => {
    // The other views wait until the first one is up.
    if (src !== wanted && loaded.size === 0) return null;
    const visible = src === shown;
    return (
      <img
        key={src}
        src={getAssetPath(src.replace(/ /g, '%20'))}
        alt={visible ? alt : ''}
        aria-hidden={!visible}
        loading={loading}
        decoding="async"
        draggable={false}
        className={`absolute inset-0 w-full h-full select-none pointer-events-none ${className}`}
        style={{
          opacity: visible ? 1 : 0,
          zIndex: visible ? 1 : 0,
          transition: opaque && !visible
            ? `opacity 0s linear ${FADE_MS}ms`
            : entering
            ? `opacity ${ENTER_MS}ms ease-in-out ${enterDelay}ms`
            : `opacity ${FADE_MS}ms var(--ease-gentle)`,
          willChange: images.length > 1 ? 'opacity' : undefined,
        }}
        onLoad={(e) => markLoaded(e.currentTarget, src)}
        onError={() => setFailed((prev) => new Set(prev).add(src))}
      />
    );
  });
}
