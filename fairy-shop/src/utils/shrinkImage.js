export const canvasToBlob = (canvas, type, quality) =>
  new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not create the image'))), type, quality);
  });

// Redraws a photo as a smaller JPEG. This also drops its metadata, including
// any GPS location. Rejects when the browser can't open the file.
export const shrinkImage = async (file, maxEdge) => {
  const url = URL.createObjectURL(file);
  try {
    // <img> rather than createImageBitmap: it applies EXIF rotation everywhere.
    const image = new Image();
    image.src = url;
    await image.decode();

    const scale = Math.min(1, maxEdge / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const ctx = canvas.getContext('2d');
    // JPEG has no transparency; without this, clear areas turn black.
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await canvasToBlob(canvas, 'image/jpeg', 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
};
