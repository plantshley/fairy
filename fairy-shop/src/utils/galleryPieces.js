// Groups the gallery manifest into pieces, so several photos of one creature
// share a grid spot. Files named "<name>", "<name>-2", "<name>-3" group on their
// own. Photos that kept their camera names are listed here, cover photo first.
import galleryManifest from '../galleryManifest.json';

const SAME_PIECE = {
  crochet: [
    ['20230116_105732', '20230116_105805'],
    ['20240527_111602', '20240521_140716', '20240525_080527'],
    ['20250131_120335', '20250131_120740', '20250131_120752', '20250131_120851'],
    ['20260313_114728', '20260313_114757'],
    ['20260410_115028', '20260410_115037'],
    ['20260620_172853', '20260620_172845', '20260620_172725'],
    ['20261218_114243', '20261218_114253'],
  ],
};

const nameOf = (path) => path.split('/').pop().replace(/\.[^.]+$/, '');

const groupImages = (key) => {
  const listed = new Map();
  (SAME_PIECE[key] || []).forEach((names) => names.forEach((name, order) => listed.set(name, { id: names[0], order })));

  // Each piece takes the grid spot of its first photo in the manifest.
  const pieces = new Map();
  (galleryManifest[key] || []).forEach((path) => {
    const name = nameOf(path);
    const [, base, n] = name.match(/^(.+)-(\d)$/) || [null, name, 1];
    const { id, order } = listed.get(name) || { id: base, order: Number(n) };
    if (!pieces.has(id)) pieces.set(id, []);
    pieces.get(id).push({ path, order });
  });

  return [...pieces].map(([id, photos]) => ({
    id,
    images: photos.sort((a, b) => a.order - b.order).map((photo) => photo.path),
  }));
};

const memo = (build) => {
  const cache = new Map();
  return (key) => {
    if (!cache.has(key)) cache.set(key, build(key));
    return cache.get(key);
  };
};

export const getGalleryPieces = memo(groupImages);

// Every photo in grid order, with each piece's views side by side. The lightbox
// arrows page through this.
export const getGalleryImages = memo((key) => getGalleryPieces(key).flatMap((piece) => piece.images));
