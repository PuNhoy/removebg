export const MAX_IMAGE_DIMENSION = 2000;

const SUPPORTED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const SUPPORTED_IMAGE_EXTENSIONS = /\.(jpe?g|png|webp)$/i;

/**
 * Validates that a File is a JPG, PNG, or WebP image.
 */
export function isSupportedImageFile(file) {
  if (!file) return false;
  if (file.type) {
    return SUPPORTED_IMAGE_MIME_TYPES.has(file.type.toLowerCase());
  }
  return SUPPORTED_IMAGE_EXTENSIONS.test(file.name || '');
}

/**
 * Loads an image File or Blob into an HTMLImageElement and ensures its
 * temporary object URL is always revoked after decoding.
 */
export function loadImageFromBlob(blob) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(blob);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not decode the selected image file.'));
    };

    img.src = objectUrl;
  });
}

/**
 * Downscales an image if either dimension exceeds `maxDimension` (default 2000px).
 * Returns { blob, width, height, wasDownscaled, originalWidth, originalHeight }.
 */
export async function downscaleImageIfNeeded(
  file,
  maxDimension = MAX_IMAGE_DIMENSION,
  outputMimeType = 'image/png'
) {
  const img = await loadImageFromBlob(file);
  const originalWidth = img.naturalWidth || img.width;
  const originalHeight = img.naturalHeight || img.height;

  const largestSide = Math.max(originalWidth, originalHeight);
  if (largestSide <= maxDimension) {
    return {
      blob: file,
      width: originalWidth,
      height: originalHeight,
      wasDownscaled: false,
      originalWidth,
      originalHeight,
    };
  }

  // Compute proportional target dimensions capped at maxDimension.
  const scale = maxDimension / largestSide;
  const targetWidth = Math.max(1, Math.round(originalWidth * scale));
  const targetHeight = Math.max(1, Math.round(originalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is unavailable in this browser.');
  }

  // Use high-quality bicubic-like smoothing when downscaling.
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  const mime =
    file.type === 'image/jpeg' || file.type === 'image/webp'
      ? file.type
      : outputMimeType;

  const resizedBlob = await new Promise((resolve, reject) => {
    canvas.toBlob(
      (result) => {
        if (result) resolve(result);
        else reject(new Error('Failed to encode downscaled image.'));
      },
      mime,
      0.92
    );
  });

  return {
    blob: resizedBlob,
    width: targetWidth,
    height: targetHeight,
    wasDownscaled: true,
    originalWidth,
    originalHeight,
  };
}

/**
 * Strips the file extension and appends a clean suffix for downloads.
 */
export function buildOutputFilename(originalName, suffix, newExtension) {
  const base = (originalName || 'document').replace(/\.[^/.]+$/, '');
  const cleanSuffix = suffix ? `-${suffix}` : '';
  return `${base}${cleanSuffix}.${newExtension}`;
}

/**
 * Triggers a browser download for a Blob and revokes the temporary URL shortly after.
 */
export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  // Defer revocation so the browser has time to initiate the download.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
