// A single product tile for the standard-theme Shop grid: a bobbing transparent
// image (auto-cycling through extra angles) that opens the fullscreen lightbox,
// with the name, price, and a Links-styled "+ adopt" button that links to Ko-fi.
import { useEffect, useState } from 'react';
import { CrossfadeImages } from './CrossfadeImages';
import { staggerDelay } from '../utils/staggerDelay';
import { floatRhythm } from '../utils/floatRhythm';
import { HoverSparkles } from './HoverSparkles';
import { useProductImages, useImageCycle, gridSize } from '../hooks/useProductImages';
import { SHOP_URL } from '../shopProducts';

export function ShopProductCard({ product, index, currentTheme, onOpenLightbox, onImagesFound }) {
  const { gridImages, photoImages } = useProductImages(product.slug, false);
  const cycleIndex = useImageCycle(gridImages.length, index);
  const current = gridImages[cycleIndex];
  // Open fullscreen on the transparent currently shown, then let the arrows page
  // through the photos. (When a product has no transparent, `current` is already
  // a photo, so this just starts the photo set at the clicked frame.)
  const lightboxImages = current
    ? [current, ...photoImages.filter((img) => img !== current)]
    : photoImages;
  useEffect(() => onImagesFound(product.slug, photoImages), [onImagesFound, product.slug, photoImages]);
  const [isHovering, setIsHovering] = useState(false);

  return (
    <div
      className="rise-in relative group flex flex-col h-full"
      style={{ '--d': `${staggerDelay(index, 0.15, 0.08) * 1000}ms` }}
      onMouseEnter={() => setIsHovering(true)}
      onMouseLeave={() => setIsHovering(false)}
    >
      <HoverSparkles currentTheme={currentTheme} isHovering={isHovering} />
      {/* Bobbing image — click opens fullscreen */}
      <button
        type="button"
        className="floaty relative w-full aspect-square mb-2"
        onClick={() => lightboxImages.length && onOpenLightbox(product.slug, lightboxImages)}
        style={floatRhythm(index)}
        aria-label={`View ${product.title}`}
      >
        {/* Soft themed halo behind the transparent. It holds the image's place
            while it loads and brightens a little on hover. */}
        <div
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full pointer-events-none"
          style={{
            width: '88%',
            height: '88%',
            background:
              'radial-gradient(circle, var(--accent-primary) 0%, var(--accent-secondary) 45%, transparent 72%)',
            filter: 'blur(22px)',
            opacity: !current ? 0 : isHovering ? 0.5 : 0.32,
            transition: 'opacity 900ms var(--ease-gentle)',
          }}
        />
        <CrossfadeImages images={gridImages.map(gridSize)} index={cycleIndex} alt={product.title} className="object-contain drop-shadow-lg" enterDelay={(index % 4) * 120} />
      </button>

      {/* Name (left-aligned) */}
      <h3
        className="font-bonbon tracking-wide text-sm sm:text-base text-left leading-tight"
        style={{ color: 'var(--text-primary)' }}
      >
        {product.title}
      </h3>

      {/* Price (smaller) + adopt button on one row — pinned to the bottom so
          buttons align across a row even when names wrap to two lines */}
      <div className="flex justify-between items-center mt-auto pt-1 gap-2">
        <span className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
          {product.price}
        </span>
        <a
          href={product.kofiUrl || SHOP_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="adopt-btn soft-hover rounded-full px-3 py-1 text-xs font-bonbon tracking-wider whitespace-nowrap"
        >
          + adopt
        </a>
      </div>
    </div>
  );
}
