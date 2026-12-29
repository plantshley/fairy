import { motion } from 'framer-motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import { PageHeader } from '../components/PageHeader';
import { GlowText } from '../components/GlowText';
import { ShopProductCard } from '../components/ShopProductCard';
import { GalleryLightbox } from '../components/GalleryLightbox';
import { useProductLightbox } from '../hooks/useProductImages';
import { shopProducts, SHOP_CATEGORIES } from '../shopProducts';
import { trackPageView, trackTiming } from '../utils/analytics';
import { pageExit } from '../utils/pageTransition';

export const Shop = ({ currentTheme }) => {
  const entryTimeRef = useRef(null);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const lightbox = useProductLightbox();

  useEffect(() => {
    trackPageView('shop');
    entryTimeRef.current = Date.now();
    return () => {
      if (entryTimeRef.current) {
        const timeSpent = Math.round((Date.now() - entryTimeRef.current) / 1000);
        trackTiming('shop_page_time', timeSpent, 'shop_engagement');
      }
    };
  }, []);

  // Only show pills for categories that actually have a product (plus "all").
  const pills = useMemo(
    () => [
      { id: 'all', label: 'all' },
      ...SHOP_CATEGORIES.filter((c) => shopProducts.some((p) => p.category === c.id)),
    ],
    []
  );

  const filtered = useMemo(
    () =>
      selectedCategory === 'all'
        ? shopProducts
        : shopProducts.filter((p) => p.category === selectedCategory),
    [selectedCategory]
  );

  const isMidnight = currentTheme?.id === 'midnightVelvetMeadow';

  return (
    <motion.div
      className="page-enter w-full min-h-dvh flex flex-col items-center p-4 sm:p-6 lg:p-8 pb-20 lg:pb-8"
      {...pageExit}
    >
      <PageHeader title="✧･ﾟ: *✧･ﾟ:* shop *:･ﾟ✧*:･ﾟ✧" subtitle="･ﾟ✧ browse my crochet creatures ✧ﾟ･" className="mb-5" />

      {/* Filter pills — same size as the Gallery's from sm up */}
      <div className="flex flex-wrap justify-center gap-1.5 sm:gap-2 mb-6 max-w-5xl">
        {pills.map((cat) => (
          <button
            key={cat.id}
            type="button"
            className={`${selectedCategory === cat.id ? 'text-glow' : 'soft-hover'} px-2.5 sm:px-4 py-1 sm:py-2 rounded-full font-bonbon tracking-wider text-[10px] sm:text-sm`}
            style={{
              background:
                selectedCategory === cat.id
                  ? 'linear-gradient(135deg, var(--accent-primary), var(--accent-secondary))'
                  : isMidnight
                  ? 'rgba(42, 16, 53, 0.8)'
                  : 'rgba(255, 255, 255, 0.8)',
              color: selectedCategory === cat.id ? 'white' : 'var(--text-primary)',
            }}
            onClick={() => setSelectedCategory(cat.id)}
          >
            <GlowText>{cat.label}</GlowText>
          </button>
        ))}
      </div>

      {/* Keyed by category so the whole grid replays its entrance together. */}
      <div key={selectedCategory} className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 auto-rows-fr gap-4 sm:gap-6 w-full max-w-5xl">
        {filtered.map((product, i) => (
          <ShopProductCard
            key={product.slug}
            product={product}
            index={i}
            currentTheme={currentTheme}
            onOpenLightbox={lightbox.open}
            onImagesFound={lightbox.addImages}
          />
        ))}
      </div>

      {filtered.length === 0 && (
        <p className="text-center text-sm mt-8" style={{ color: 'var(--text-secondary)' }}>
          ⋆˙⟡ nothing here yet — check back soon ⟡˙⋆
        </p>
      )}

      <p className="text-sm text-center mt-10" style={{ color: 'var(--text-secondary)' }}>
        ⋆⁺₊⋆ handmade with love &amp; care · tap a plushie to see it up close ⋆⁺₊⋆
      </p>

      <GalleryLightbox
        images={lightbox.images}
        currentImage={lightbox.image}
        onClose={lightbox.close}
        onSelect={lightbox.select}
      />
    </motion.div>
  );
};
