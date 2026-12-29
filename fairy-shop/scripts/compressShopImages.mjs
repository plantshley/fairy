// Compress the Shop product images in place. Targets ONLY files whose name
// matches a product slug (or a "-N" variant of one) so we don't touch the orphan
// source photos / unused art sitting in the same folders. Balanced preset:
// downscale the longest edge to <=1400px (never upscale), palette-compress PNGs
// (keeps alpha), re-encode JPGs at mozjpeg q80. Originals are recoverable via git.
//
// SAFE TO RE-RUN: files already within 1400px AND under the size budget are
// skipped, so dropping in a new big photo and re-running only compresses the new
// one — it won't re-encode (and slowly degrade) images that are already optimized.
//
// Then makes the small copies the Shop grid shows (see shopThumbs.mjs).
//
// Run from fairy-shop/:  npm run compress-shop   (or: node scripts/compressShopImages.mjs)
import { readdir, rename, stat } from 'node:fs/promises';
import { join, extname } from 'node:path';
import sharp from 'sharp';
import { FOLDERS, matchesProduct, makeShopThumbs } from './shopThumbs.mjs';

const MAX_EDGE = 1400;

// A file is considered "already optimized" (skip it on re-runs) when it's within
// the max edge AND under a generous size budget. Freshly dropped camera exports /
// full-res art blow past these, so only genuinely-new large files get processed.
const SIZE_BUDGET = { '.png': 1.2 * 1024 * 1024, '.jpg': 0.7 * 1024 * 1024, '.jpeg': 0.7 * 1024 * 1024 };
const isAlreadyOptimized = async (filePath, ext, size) => {
  if (size >= (SIZE_BUDGET[ext] ?? Infinity)) return false;
  try {
    const { width, height } = await sharp(filePath).metadata();
    return (width ?? 0) <= MAX_EDGE && (height ?? 0) <= MAX_EDGE;
  } catch {
    return false;
  }
};

const fmtMB = (b) => (b / 1024 / 1024).toFixed(2);
let totalBefore = 0;
let totalAfter = 0;
let count = 0;
let skipped = 0;

for (const folder of FOLDERS) {
  let entries;
  try {
    entries = await readdir(folder);
  } catch {
    console.warn(`skip (missing): ${folder}`);
    continue;
  }

  for (const name of entries) {
    const ext = extname(name).toLowerCase();
    if (!['.png', '.jpg', '.jpeg'].includes(ext)) continue;
    if (!matchesProduct(name)) continue;

    const filePath = join(folder, name);
    const before = (await stat(filePath)).size;

    if (await isAlreadyOptimized(filePath, ext, before)) {
      skipped += 1;
      continue;
    }

    let pipeline = sharp(filePath).rotate().resize({
      width: MAX_EDGE,
      height: MAX_EDGE,
      fit: 'inside',
      withoutEnlargement: true,
    });

    if (ext === '.png') {
      pipeline = pipeline.png({ palette: true, quality: 82, effort: 8, compressionLevel: 9 });
    } else {
      pipeline = pipeline.jpeg({ quality: 80, mozjpeg: true });
    }

    const tmp = `${filePath}.tmp`;
    await pipeline.toFile(tmp);
    const after = (await stat(tmp)).size;

    // Only keep the re-encoded version if it actually got smaller.
    if (after < before) {
      await rename(tmp, filePath);
      totalBefore += before;
      totalAfter += after;
      count += 1;
      console.log(`${name.padEnd(40)} ${fmtMB(before)}MB -> ${fmtMB(after)}MB`);
    } else {
      const { unlink } = await import('node:fs/promises');
      await unlink(tmp);
      console.log(`${name.padEnd(40)} kept original (${fmtMB(before)}MB, no gain)`);
    }
  }
}

console.log(
  `\n${count} files compressed: ${fmtMB(totalBefore)}MB -> ${fmtMB(totalAfter)}MB ` +
    `(saved ${fmtMB(totalBefore - totalAfter)}MB) · ${skipped} already optimized (skipped)`
);

await makeShopThumbs();
