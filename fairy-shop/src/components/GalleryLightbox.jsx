// Shared fullscreen image lightbox (scroll-to-zoom, drag-to-pan, prev/next).
// Used by the Shop and Gallery pages on every theme so the viewer behaves
// identically. The parent owns which image is open; this owns the transient
// zoom/pan state and the body-scroll lock.
import { motion, AnimatePresence } from 'framer-motion';
import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { getAssetPath } from '../utils/assetPath';

const imageUrl = (path) => getAssetPath(path.replace(/ /g, '%20'));

// The button is a tall strip down the screen edge, so a near miss on the arrow
// still changes the image instead of closing the lightbox.
const ArrowButton = ({ side, onClick }) => (
  <button
    type="button"
    aria-label={side === 'left' ? 'Previous image' : 'Next image'}
    className={`group absolute top-20 bottom-14 w-16 sm:w-28 lg:w-44 flex items-center text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/60 ${
      side === 'left' ? 'left-0 justify-start pl-4 sm:pl-6' : 'right-0 justify-end pr-4 sm:pr-6'
    }`}
    style={{ zIndex: 100 }}
    onClick={(e) => {
      e.stopPropagation();
      onClick();
    }}
  >
    <span className="text-4xl sm:text-5xl font-bold opacity-80 transition-opacity duration-300 group-hover:opacity-100">
      {side === 'left' ? '←' : '→'}
    </span>
  </button>
);

export function GalleryLightbox({ images, currentImage, onClose, onSelect }) {
  const [zoomLevel, setZoomLevel] = useState(1);
  const [dragPosition, setDragPosition] = useState({ x: 0, y: 0 });
  // Every image shown so far. One still fading out can come back, or finish
  // loading late, and must not hide the current one.
  const [loaded, setLoaded] = useState(() => new Set());
  const markLoaded = (path) => setLoaded((prev) => new Set(prev).add(path));
  const dialogRef = useRef(null);
  const pressedBackdrop = useRef(false);

  const currentIndex = currentImage ? images.indexOf(currentImage) : -1;

  // Reset zoom/pan whenever the displayed image changes.
  useEffect(() => {
    setZoomLevel(1);
    setDragPosition({ x: 0, y: 0 });
  }, [currentImage]);

  // Lock body scroll while open.
  useEffect(() => {
    document.body.style.overflow = currentImage ? 'hidden' : 'unset';
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [currentImage]);

  // Move keyboard focus into the lightbox, and back to where it was on close.
  const isOpen = Boolean(currentImage);
  useEffect(() => {
    if (!isOpen) return undefined;
    const opener = document.activeElement;
    dialogRef.current?.focus();
    return () => opener?.focus?.({ preventScroll: true });
  }, [isOpen]);

  const close = () => {
    onClose();
    setZoomLevel(1);
    setDragPosition({ x: 0, y: 0 });
  };

  // Wraps around, so both arrows are always there to click.
  const neighbor = (step) => images[(currentIndex + step + images.length) % images.length];

  useEffect(() => {
    if (currentIndex < 0) return undefined;
    // Have both neighbors ready so the crossfade starts right away.
    [neighbor(1), neighbor(-1)].forEach((path) => {
      new Image().src = imageUrl(path);
    });
    const onKey = (e) => {
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowRight') onSelect(neighbor(1));
      else if (e.key === 'ArrowLeft') onSelect(neighbor(-1));
      else if (e.key === 'Tab') {
        // Keep Tab inside the lightbox.
        const buttons = [...dialogRef.current.querySelectorAll('button')];
        const at = buttons.indexOf(document.activeElement);
        const next = e.shiftKey ? (at <= 0 ? buttons.length - 1 : at - 1) : (at + 1) % buttons.length;
        e.preventDefault();
        buttons[next].focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // The rest only change along with these.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentIndex, images]);

  // Portaled to <body> so it covers the nav, music, and theme buttons.
  return createPortal(
    <AnimatePresence>
      {currentImage && (
        <motion.div
          ref={dialogRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-label="Image viewer"
          className="fixed inset-0 bg-black/90 z-[60] overflow-hidden focus:outline-none"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
          // Letting go of a drag over a button also counts as a click here, so
          // only close when the press started on the backdrop too.
          onPointerDown={(e) => { pressedBackdrop.current = e.target === e.currentTarget; }}
          onClick={(e) => { if (pressedBackdrop.current && e.target === e.currentTarget) close(); }}
          onWheel={(e) => {
            e.preventDefault();
            e.stopPropagation();
            const delta = e.deltaY * -0.001;
            setZoomLevel((prev) => Math.max(1, Math.min(5, prev + delta)));
          }}
        >
          <button
            type="button"
            aria-label="Close"
            className="lightbox-close absolute top-2 right-2 w-14 h-14 flex items-center justify-center text-white text-4xl font-bold transition-opacity duration-300 hover:opacity-70"
            style={{ zIndex: 101 }}
            onClick={(e) => {
              e.stopPropagation();
              close();
            }}
          >
            ×
          </button>

          {/* Zoom indicator */}
          {zoomLevel > 1 && (
            <motion.div
              className="absolute top-4 left-4 text-white text-sm font-bonbon tracking-wider px-3 py-2 rounded-full pointer-events-none"
              style={{ background: 'rgba(255, 255, 255, 0.1)', zIndex: 100 }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
            >
              {Math.round(zoomLevel * 100)}%
            </motion.div>
          )}

          {images.length > 1 && (
            <>
              <ArrowButton side="left" onClick={() => onSelect(neighbor(-1))} />
              <ArrowButton side="right" onClick={() => onSelect(neighbor(1))} />
            </>
          )}

          {/* The old and new image share the same spot and crossfade. */}
          <AnimatePresence>
            <motion.div
              key={currentImage}
              className="absolute inset-0 p-4 flex items-center justify-center pointer-events-none"
              initial={{ opacity: 0 }}
              animate={{ opacity: loaded.has(currentImage) ? 1 : 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.5, ease: 'easeInOut' }}
            >
              <motion.img
                src={imageUrl(currentImage)}
                alt="Selected gallery image"
                className="max-w-full max-h-full object-contain text-white select-none pointer-events-auto"
                style={{ cursor: zoomLevel > 1 ? 'grab' : 'default' }}
                initial={{ scale: 0.8 }}
                animate={{ scale: 0.8 * zoomLevel, x: dragPosition.x, y: dragPosition.y }}
                transition={{ duration: 0.25, ease: 'easeOut' }}
                onLoad={() => markLoaded(currentImage)}
                onError={() => markLoaded(currentImage)}
                onClick={(e) => e.stopPropagation()}
                drag={zoomLevel > 1}
                dragConstraints={{ left: -1000, right: 1000, top: -1000, bottom: 1000 }}
                dragElastic={0.05}
                onDragEnd={(_e, info) => {
                  setDragPosition((prev) => ({ x: prev.x + info.offset.x, y: prev.y + info.offset.y }));
                }}
                whileDrag={{ cursor: 'grabbing' }}
              />
            </motion.div>
          </AnimatePresence>

          {/* Hint */}
          <motion.p
            className="absolute bottom-4 inset-x-0 text-center text-white text-xs font-bonbon tracking-wider pointer-events-none"
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.5 }}
            transition={{ delay: 1, duration: 0.6 }}
          >
            scroll to zoom • drag to pan
          </motion.p>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
