// Resize the site-wide character art and nav icons and convert them to WebP.
// These PNGs were exported at up to 2208px but render at 20-144px, so the home
// page was downloading ~10 MB of pixels nobody could see.
//
// The long edge targets leave headroom for 3x-DPR phones: art renders at most
// 144px (Home header) / 128px (ThemeSelector creature), icons at most 96px
// (visualis on the build page).
//
// Each source PNG is replaced by <name>.webp and the PNG is deleted (originals
// are recoverable via git). Files already converted are skipped, so this is
// safe to re-run. To add new art: drop the full-size PNG in public/, add its
// path below, run the script, and reference the .webp from code.
//
// Run from fairy-shop/:  npm run optimize-art
import { access, stat, unlink } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __dirname = dirname(fileURLToPath(import.meta.url));
const publicDir = join(__dirname, '..', 'public');

const ART_EDGE = 512;
const ICON_EDGE = 256;

const ART = [
  // Home.jsx header art (default + per-theme variants)
  'cutie-wizard-star1.png',
  'sparkle-bun1.png',
  'scootaloo1.png',
  'cutie-wizard1.png',
  'lil demon.png',
  'lil spooky2.png',
  'pupper1.png',
  'sparkle bun2.png',
  'lil kitty1.png',
  // ThemeSelector.jsx creatures
  'heart-bright1.png',
  'disco-fever-griffon.png',
  'moon-custom1.png',
  'glacial-seas-dolphin1.png',
  'homura1.png',
  'marcie1.png',
  'rarity1.png',
];

const ICONS = [
  'house.png',
  'rich.png',
  'moon.png',
  'rainbow.png',
  'visualis.png',
  'icons/acc-icon.png',
];

const exists = (p) => access(p).then(() => true, () => false);
const fmtKB = (b) => `${Math.round(b / 1024)}KB`;

let totalBefore = 0;
let totalAfter = 0;
let converted = 0;
let skipped = 0;
let failed = 0;

const jobs = [
  ...ART.map((rel) => ({ rel, edge: ART_EDGE })),
  ...ICONS.map((rel) => ({ rel, edge: ICON_EDGE })),
];

for (const { rel, edge } of jobs) {
  const src = join(publicDir, rel);
  const dest = src.replace(/\.png$/i, '.webp');

  if (!(await exists(src))) {
    if (await exists(dest)) {
      skipped += 1;
    } else {
      failed += 1;
      console.warn(`missing: ${rel} (no .png or .webp)`);
    }
    continue;
  }

  try {
    const before = (await stat(src)).size;
    await sharp(src)
      .resize({ width: edge, height: edge, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 90, alphaQuality: 100, effort: 6 })
      .toFile(dest);
    const after = (await stat(dest)).size;
    await unlink(src);

    totalBefore += before;
    totalAfter += after;
    converted += 1;
    console.log(`${rel.padEnd(32)} ${fmtKB(before).padStart(7)} -> ${fmtKB(after)}`);
  } catch (err) {
    failed += 1;
    console.error(`failed: ${rel}: ${err.message}`);
  }
}

console.log(
  `\n${converted} converted: ${fmtKB(totalBefore)} -> ${fmtKB(totalAfter)} · ` +
    `${skipped} already done · ${failed} failed`
);
if (failed) process.exitCode = 1;
