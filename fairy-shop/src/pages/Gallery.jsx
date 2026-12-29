import { motion } from 'framer-motion';
import { useState, useEffect } from 'react';
import { PageHeader } from '../components/PageHeader';
import { TextReveal } from '../components/TextReveal';
import { HoverSparkles } from '../components/HoverSparkles';
import { CrossfadeImages } from '../components/CrossfadeImages';
import { GalleryLightbox } from '../components/GalleryLightbox';
import { useImageCycle } from '../hooks/useProductImages';
import galleryManifest from '../galleryManifest.json';
import { getAssetPath } from '../utils/assetPath';
import { getGalleryPieces, getGalleryImages } from '../utils/galleryPieces';
import { pageExit } from '../utils/pageTransition';
import { staggerDelay } from '../utils/staggerDelay';
import { trackEvent } from '../utils/analytics';
import { categories } from '../galleryCategories';

// One grid spot. A piece with several photos crossfades through them.
const GalleryTile = ({ piece, index, currentTheme, onOpen }) => {
  const cycleIndex = useImageCycle(piece.images.length, index);
  return (
    <button
      type="button"
      aria-label={`View image ${index + 1}`}
      className="rise-in soft-grow relative aspect-square rounded-2xl overflow-hidden cursor-pointer shadow-xl"
      style={{
        backgroundColor: currentTheme?.id === 'midnightVelvetMeadow' ? 'rgba(42, 16, 53, 0.3)' : 'rgba(255, 255, 255, 0.3)',
        '--d': `${staggerDelay(index, 0.1, 0.05) * 1000}ms`,
      }}
      onClick={() => onOpen(piece.images[cycleIndex])}
    >
      <CrossfadeImages images={piece.images} index={cycleIndex} className="object-cover" loading="lazy" opaque />
    </button>
  );
};

const CategoryBox = ({ category, isHovered, currentTheme, onMouseEnter, onMouseLeave, onClick }) => {
  const [failed, setFailed] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  const images = galleryManifest[category.key] || [];
  // Look for a file named "preview" (with any extension) first, otherwise use first image
  const previewImage = images.find(img => img.toLowerCase().includes('/preview.')) || images[0] || '';

  // Check if mobile on mount and resize
  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 640);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Only encode spaces in the path, leave other special characters
  const imagePath = previewImage && getAssetPath(`/${previewImage.replace(/ /g, '%20')}`);
  const imageUrl = failed ? null : imagePath;

  // A background image can't report a failed load, so load it here too.
  useEffect(() => {
    if (!imagePath) return;
    const img = new Image();
    img.onerror = () => {
      console.error(`[${category.name}] Failed to load:`, imagePath);
      setFailed(true);
    };
    img.src = imagePath;
  }, [imagePath, category.name]);

  const getClassName = () => {
    const baseClass = 'relative';
    if (currentTheme?.id === 'glitterGroovyRainbow') {
      return `${baseClass} rainbow-glow-card`;
    }
    return baseClass;
  };

  return (
    <div
      className={getClassName()}
      style={{
        flex: isHovered ? (isMobile ? '2' : '3') : '0.5',
        height: isMobile ? '250px' : '500px',
        minHeight: isMobile ? '250px' : '500px',
        minWidth: isMobile ? '80px' : 'auto',
        transition: 'flex 0.8s var(--ease-soft)',
        position: 'relative',
      }}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      onClick={onClick}
    >
      {/* The rainbow theme has its own glow, from rainbow-glow-card */}
      <HoverSparkles
        currentTheme={currentTheme}
        isHovering={isHovered && currentTheme?.id !== 'glitterGroovyRainbow'}
        className="-inset-[8%] z-30"
      />

      <div
        className={`rounded-3xl overflow-hidden cursor-pointer relative ${isMobile ? '' : 'shadow-2xl'}`}
        style={{
          width: '100%',
          height: '100%',
          border: `3px solid ${isHovered ? 'var(--accent-primary)' : 'transparent'}`,
          transition: 'border-color 0.5s var(--ease-soft)',
        }}
      >
        {/* Background image layer */}
        {imageUrl && (
          <div
            className="absolute inset-0"
            style={{
              backgroundImage: `url(${imageUrl})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
              backgroundRepeat: 'no-repeat',
            }}
          />
        )}

        {/* Fallback background for missing images */}
        {!imageUrl && (
          <div
            className="absolute inset-0"
            style={{
              backgroundColor: currentTheme?.id === 'midnightVelvetMeadow' ? 'rgba(42, 16, 53, 0.9)' : 'rgba(255, 255, 255, 0.9)',
            }}
          />
        )}

        {/* Overlay gradient */}
        <div
          className="absolute inset-0 transition-all duration-500"
          style={{
            background: isHovered
              ? 'linear-gradient(to top, rgba(0,0,0,0.8) 0%, rgba(0,0,0,0.3) 50%, transparent 100%)'
              : 'linear-gradient(to top, rgba(0,0,0,0.6) 0%, rgba(0,0,0,0.4) 100%)',
          }}
        />

        {/* Category info */}
        <div
          className={`absolute left-0 right-0 p-2 sm:p-4 md:p-6 text-white transition-all duration-500 ${isMobile ? 'top-1/2 -translate-y-1/2' : 'bottom-0'}`}
          style={{
            opacity: isHovered ? 1 : 0.9,
            transform: isHovered && !isMobile ? 'translateY(0)' : !isMobile ? 'translateY(10px)' : undefined,
          }}
        >
          <h2 className={`font-bonbon tracking-wider text-xs sm:text-lg md:text-2xl mb-0.5 sm:mb-1 px-1 ${isMobile ? 'text-left break-words' : 'text-center'}`}>{category.name}</h2>
          {!isMobile && (
            // Grows open rather than popping in.
            <div
              className="grid"
              style={{
                gridTemplateRows: isHovered ? '1fr' : '0fr',
                opacity: isHovered ? 0.9 : 0,
                transition: 'grid-template-rows 0.8s var(--ease-soft), opacity 0.6s var(--ease-gentle)',
              }}
            >
              <p className="overflow-hidden min-h-0 text-center text-xs sm:text-sm font-jetbrains">
                ♡ {category.description} ♡
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const Gallery = ({ currentTheme }) => {
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [selectedImage, setSelectedImage] = useState(null);
  const [hoveredCategory, setHoveredCategory] = useState(null);

  if (selectedCategory) {
    const pieces = getGalleryPieces(selectedCategory.key);
    const [decoLeft, decoRight] = selectedCategory.deco;

    return (
      <motion.div
        key="category"
        className="page-enter w-full min-h-dvh flex flex-col items-center p-4 sm:p-6 lg:p-8 pb-20 lg:pb-8"
        {...pageExit}
      >
        {/* On phones the back button is small and top right, above the title. From
            sm up it's to the left of the title, and the side padding clears
            the music button, which is fixed in the corner below lg. */}
        <div className="w-full max-w-7xl mb-4 sm:mb-6 flex flex-col sm:flex-row items-center sm:justify-between gap-y-2 px-2 sm:px-7 lg:px-0">
          <button
            type="button"
            className="text-glow relative self-end sm:self-auto flex items-center px-2.5 sm:px-4 py-0.5 sm:py-2 rounded-full font-bonbon tracking-wider text-xs sm:text-sm before:absolute before:-inset-2.5 before:content-[''] sm:before:hidden"
            style={{
              background: 'linear-gradient(135deg, var(--accent-primary), var(--accent-secondary))',
              color: 'white',
            }}
            onClick={() => setSelectedCategory(null)}
          >
            ← back
          </button>

          <h1 className="font-kalnia text-2xl md:text-3xl text-center">
            <TextReveal key={selectedCategory.id} text={`${decoLeft} ${selectedCategory.name} ${decoRight}`} gradient delay={150} />
          </h1>

          <div className="hidden sm:block w-[5.5rem]" /> {/* Spacer for centering */}
        </div>

        {/* Category navigation tabs */}
        <div className="flex gap-1.5 sm:gap-2 mb-4 sm:mb-6 flex-wrap justify-center px-2 sm:px-0">
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              className={`${selectedCategory.id === cat.id ? 'text-glow' : 'soft-hover'} px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-full font-bonbon tracking-wider text-xs sm:text-sm`}
              style={{
                background: selectedCategory.id === cat.id
                  ? 'linear-gradient(135deg, var(--accent-primary), var(--accent-secondary))'
                  : currentTheme?.id === 'midnightVelvetMeadow' ? 'rgba(42, 16, 53, 0.8)' : 'rgba(255, 255, 255, 0.8)',
                color: selectedCategory.id === cat.id ? 'white' : 'var(--text-primary)',
              }}
              onClick={() => {
                setSelectedCategory(cat);
                setSelectedImage(null);
                trackEvent('gallery_category_selected', {
                  category_id: cat.id,
                  category_name: cat.name,
                  source: 'tab_navigation',
                });
              }}
            >
              {cat.name}
            </button>
          ))}
        </div>

        {/* Image grid. Keyed by category so every tile replays its entrance. */}
        <div
          key={selectedCategory.id}
          className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2 sm:gap-4 w-full max-w-7xl px-2 sm:px-0"
        >
          {pieces.map((piece, index) => (
            <GalleryTile
              key={piece.id}
              piece={piece}
              index={index}
              currentTheme={currentTheme}
              onOpen={(imagePath) => {
                setSelectedImage(imagePath);
                trackEvent('gallery_image_clicked', {
                  category_id: selectedCategory.id,
                  category_name: selectedCategory.name,
                  image_path: imagePath,
                  image_index: index,
                });
              }}
            />
          ))}
        </div>

        {/* Lightbox for selected image */}
        <GalleryLightbox
          images={getGalleryImages(selectedCategory.key)}
          currentImage={selectedImage}
          onClose={() => setSelectedImage(null)}
          onSelect={setSelectedImage}
        />
      </motion.div>
    );
  }

  return (
    <motion.div
      key="categories"
      className="page-enter w-full min-h-dvh flex flex-col items-center p-4 sm:p-6 lg:p-8 pb-20 lg:pb-8"
      {...pageExit}
    >
      <PageHeader title="₊˚⊹♡ gallery ♡⊹˚₊" subtitle="⊹ creations & artwork ⊹" className="mb-4" />

      {/* Expandable category boxes */}
      <div
        className="flex flex-row gap-2 sm:gap-4 w-full max-w-6xl items-stretch pb-5 sm:pb-4 pt-8 overflow-x-auto sm:overflow-x-visible"
        style={{
          overflowY: 'visible'
        }}
      >
        {categories.map((category) => (
          <CategoryBox
            key={category.id}
            category={category}
            isHovered={hoveredCategory === category.id}
            currentTheme={currentTheme}
            onMouseEnter={() => setHoveredCategory(category.id)}
            onMouseLeave={() => setHoveredCategory(null)}
            onClick={() => {
              setSelectedCategory(category);
              setHoveredCategory(null); // The box is gone before the pointer can leave it.
              trackEvent('gallery_category_selected', {
                category_id: category.id,
                category_name: category.name,
              });
            }}
          />
        ))}
      </div>

      <p className="fade-in mt-8 text-xs sm:text-sm px-4 text-center" style={{ color: 'var(--text-secondary)', '--d': '600ms' }}>
        <span className="hidden sm:inline">⋆｡°✩ hover to preview, click to explore ✩°｡⋆</span>
        <span className="sm:hidden">⋆｡°✩ tap to explore ✩°｡⋆</span>
      </p>
    </motion.div>
  );
};
