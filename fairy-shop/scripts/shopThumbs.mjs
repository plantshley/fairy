// Small copies of the product images for the Shop grid, which shows them at
// about 250px, and src/shopImages.json, the list of every product's images. The
// full-size files are only downloaded in the lightbox.
//
//   public/shop/product-photos/blip.jpg
//     -> public/shop/small/product-photos/blip.jpg.webp
//
// The site builds that name in gridSize (src/hooks/useProductImages.js).
// compressShopImages.mjs runs this at the end.
import { mkdir, readFile, readdir, stat, unlink, writeFile } from 'node:fs/promises';
import { join, dirname, extname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const shopDir = join(root, 'public', 'shop');
const smallDir = join(shopDir, 'small');
const SMALL_EDGE = 640; // Covers 2x screens at the widest tile, and 3x phones.
const BATCH = 8;

export const FOLDERS = ['product-transparents', 'product-photos'].map((name) => join(shopDir, name));

// Pull the product slugs straight out of shopProducts.js so this stays in sync.
const src = await readFile(join(root, 'src', 'shopProducts.js'), 'utf8');
const slugs = new Set([...src.matchAll(/slug:\s*'([^']+)'/g)].map((m) => m[1]));

// A filename belongs to a product if it's "<slug>.ext" or "<slug>-<n>.ext".
export const matchesProduct = (name) => {
  const stem = basename(name, extname(name));
  return slugs.has(stem) || slugs.has(stem.replace(/-\d+$/, ''));
};

// "<slug>", "<slug>-2", "<slug>-3", ... up to the first gap. If an image was saved
// in both formats, the first extension wins.
const variantsOf = (slug, folderName, names, exts) => {
  const found = [];
  for (let n = 1; ; n += 1) {
    const stem = n > 1 ? `${slug}-${n}` : slug;
    const ext = exts.find((e) => names.has(`${stem}.${e}`));
    if (!ext) return found;
    found.push(`shop/${folderName}/${stem}.${ext}`);
  }
};

const writeImageList = async () => {
  const [transparents, photos] = await Promise.all(FOLDERS.map(async (folder) => new Set(await readdir(folder))));
  const list = {};
  for (const slug of slugs) {
    const entry = {
      transparents: variantsOf(slug, 'product-transparents', transparents, ['png', 'jpg']),
      photos: variantsOf(slug, 'product-photos', photos, ['jpg', 'png']),
    };
    if (entry.transparents.length || entry.photos.length) list[slug] = entry;
    else console.warn(`No images found for ${slug}`);
  }
  await writeFile(join(root, 'src', 'shopImages.json'), `${JSON.stringify(list, null, 2)}\n`);
};

// Every copy is remade each time, because file dates don't show whether a photo
// was replaced. Files are only written when they change, so git stays quiet.
export async function makeShopThumbs() {
  let written = 0;
  let removed = 0;
  let fullBytes = 0;
  let smallBytes = 0;

  for (const folder of FOLDERS) {
    const outDir = join(smallDir, basename(folder));
    await mkdir(outDir, { recursive: true });
    // Lowercase extensions only: the site doesn't look for any others.
    const names = (await readdir(folder)).filter((name) => /\.(png|jpg)$/.test(name) && matchesProduct(name));

    const makeOne = async (name) => {
      const small = await sharp(join(folder, name))
        .rotate()
        .resize({ width: SMALL_EDGE, height: SMALL_EDGE, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 82, alphaQuality: 90 })
        .toBuffer();
      const outPath = join(outDir, `${name}.webp`);
      const old = await readFile(outPath).catch(() => null);
      if (!old?.equals(small)) {
        await writeFile(outPath, small);
        written += 1;
      }
      const { size } = await stat(join(folder, name));
      fullBytes += size;
      smallBytes += small.length;
    };
    for (let i = 0; i < names.length; i += BATCH) {
      await Promise.all(names.slice(i, i + BATCH).map(makeOne));
    }

    // Drop copies of images that are gone, or the grid would still show them.
    const wanted = new Set(names.map((name) => `${name}.webp`));
    for (const name of await readdir(outDir)) {
      if (name.endsWith('.webp') && !wanted.has(name)) {
        await unlink(join(outDir, name));
        removed += 1;
      }
    }
  }

  await writeImageList();

  const mb = (bytes) => (bytes / 1024 / 1024).toFixed(1);
  console.log(
    `Small grid copies: ${written} written, ${removed} removed. ` +
      `All of them come to ${mb(smallBytes)}MB, against ${mb(fullBytes)}MB full size.`
  );
}
