import { useCallback, useEffect, useState } from 'react';
import { probeVariants } from '../utils/probeVariants';
import { productTransparent, productPhoto } from '../shopProducts';
import shopImages from '../shopImages.json';

const NONE = [];

const listed = new Set(Object.values(shopImages).flatMap((p) => [...p.transparents, ...p.photos]));

// The small copy of a product image, for the grid (see scripts/shopThumbs.mjs).
// An image that hasn't been through compress-shop yet is shown at full size.
export const gridSize = (path) =>
  listed.has(path) ? `${path.replace('shop/', 'shop/small/')}.webp` : path;

// A product's images, as full-size paths. They're listed in src/shopImages.json,
// which compress-shop writes. A product that isn't there yet has its images
// looked up by name instead (see src/shopProducts.js for naming).
//   gridImages  — what the grid shows: transparents on standard themes
//                 (falling back to photos if the product has no transparent),
//                 photos on the pixel theme.
//   photoImages — always the photo set; used by the fullscreen lightbox on both
//                 themes (falls back to gridImages if there are no photos).
export function useProductImages(slug, pixel) {
  const known = shopImages[slug];
  const [gridImages, setGridImages] = useState(NONE);
  const [photoImages, setPhotoImages] = useState(NONE);

  useEffect(() => {
    if (known) return undefined;
    let cancelled = false;
    const probes = [];
    const probe = (candidates, onFirst) => {
      probes.push(probeVariants(candidates, onFirst));
      return probes.at(-1);
    };
    const showFirst = (path) => {
      if (!cancelled) setGridImages([path]);
    };

    // The grid shows a product's first image as soon as it's in. The rest join
    // once they have all been found.
    const probePhotos = async (forGrid) => {
      const photos = await probe((n) => productPhoto(slug, n), forGrid ? showFirst : undefined);
      if (cancelled) return;
      setPhotoImages(photos);
      if (forGrid) setGridImages(photos);
    };

    (async () => {
      if (pixel) {
        probePhotos(true);
        return;
      }
      let photosStarted = false;
      const transparents = await probe((n) => productTransparent(slug, n), (path) => {
        if (cancelled) return;
        showFirst(path);
        photosStarted = true;
        probePhotos(false);
      });
      if (cancelled) return;
      if (transparents.length) setGridImages(transparents);
      else if (!photosStarted) probePhotos(true);
    })();
    return () => {
      cancelled = true;
      probes.forEach((p) => p.abort());
    };
  }, [slug, pixel, known]);

  if (known) {
    const { transparents, photos } = known;
    return { gridImages: pixel || !transparents.length ? photos : transparents, photoImages: photos };
  }
  return { gridImages, photoImages };
}

// The shop page's lightbox. A product can be opened before all its photos are in,
// so its card reports them with addImages(slug, images) and they join the end.
export function useProductLightbox() {
  const [state, setState] = useState({ slug: null, images: [], image: null });

  const open = useCallback((slug, images) => setState({ slug, images, image: images[0] }), []);
  const select = useCallback((image) => setState((s) => ({ ...s, image })), []);
  const close = useCallback(() => setState((s) => ({ ...s, image: null })), []);
  const addImages = useCallback((slug, images) => setState((s) => {
    const added = s.slug === slug ? images.filter((img) => !s.images.includes(img)) : [];
    return added.length ? { ...s, images: [...s.images, ...added] } : s;
  }), []);

  return { images: state.images, image: state.image, open, select, close, addImages };
}

// Advances an index through `count` images on an interval, with a per-card
// stagger so a grid of cards doesn't crossfade in unison. Returns 0 (no timer)
// when there are fewer than 2 images.
export function useImageCycle(count, staggerIndex = 0, intervalMs = 4000) {
  const [index, setIndex] = useState(0);
  // Reset to the first image whenever the image count changes (set-state-during-
  // render is the idiomatic React way to adjust state on a changed input).
  const [prevCount, setPrevCount] = useState(count);
  if (count !== prevCount) {
    setPrevCount(count);
    setIndex(0);
  }

  useEffect(() => {
    if (count < 2) return undefined;
    let interval;
    const advance = () => {
      if (!document.body.classList.contains('reduce-motion')) setIndex((i) => (i + 1) % count);
    };
    const timeout = setTimeout(() => {
      advance();
      interval = setInterval(advance, intervalMs);
    }, intervalMs / 2 + (staggerIndex % 8) * 400);
    return () => {
      clearTimeout(timeout);
      if (interval) clearInterval(interval);
    };
  }, [count, staggerIndex, intervalMs]);

  return count > 0 ? index % count : 0;
}
