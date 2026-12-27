// A tiny summary of a design, so the contest script can tell when someone
// enters the same one twice. Comparing image files doesn't work: they change
// with the window size, even when the design doesn't.
// apps-script/Code.gs compares these, so keep GRID in sync with SIGNATURE_BYTES there.
const GRID = 24;
const VISIBLE_ALPHA = 40;

/** Average color of each cell in a grid over the drawn area, as base64. Needs a transparent background. */
export const designSignature = (canvas) => {
  const { width, height } = canvas;
  const { data } = canvas.getContext('2d').getImageData(0, 0, width, height);

  let left = width, top = height, right = -1, bottom = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] < VISIBLE_ALPHA) continue;
      if (x < left) left = x;
      if (x > right) right = x;
      if (y < top) top = y;
      if (y > bottom) bottom = y;
    }
  }
  if (right < 0) { left = 0; top = 0; right = width - 1; bottom = height - 1; }

  const columns = right - left + 1;
  const rows = bottom - top + 1;
  const sums = new Float64Array(GRID * GRID * 4);
  const counts = new Float64Array(GRID * GRID);
  for (let y = top; y <= bottom; y++) {
    const cellY = Math.floor(((y - top) * GRID) / rows);
    for (let x = left; x <= right; x++) {
      const cell = cellY * GRID + Math.floor(((x - left) * GRID) / columns);
      const i = (y * width + x) * 4;
      const alpha = data[i + 3] / 255;
      sums[cell * 4] += data[i] * alpha;
      sums[cell * 4 + 1] += data[i + 1] * alpha;
      sums[cell * 4 + 2] += data[i + 2] * alpha;
      sums[cell * 4 + 3] += data[i + 3];
      counts[cell] += 1;
    }
  }
  const bytes = Array.from(sums, (sum, i) => Math.round(sum / (counts[Math.floor(i / 4)] || 1)));
  return btoa(String.fromCharCode(...bytes));
};
