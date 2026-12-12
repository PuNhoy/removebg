/**
 * Document cleaning utilities using HTML5 Canvas pixel processing.
 *
 * Pipeline overview:
 * 1. Extract source RGBA pixel data (already downscaled <= 2000px).
 * 2. Estimate uneven illumination / shadows by creating a heavily blurred copy
 *    of the image (via downsampled multi-pass box blur to approximate a large
 *    Gaussian blur quickly and without dark edge halos).
 * 3. Divide each pixel by its local blurred illumination estimate to flatten
 *    shadows and normalize the paper background toward pure white.
 * 4. Apply paper-whitening and text-contrast curves controlled by `strength`
 *    (0–100) and either preserve ink/highlight colors or convert to B&W.
 */

/**
 * Fast 1D horizontal/vertical box blur on a 3-channel Float32Array with
 * edge clamping so page borders never darken.
 */
function boxBlurRGB(src, dst, width, height, radius) {
  const tmp = new Float32Array(src.length);
  const windowSize = radius * 2 + 1;

  // Horizontal pass
  for (let y = 0; y < height; y++) {
    const rowOffset = y * width * 3;
    let rSum = 0;
    let gSum = 0;
    let bSum = 0;

    for (let dx = -radius; dx <= radius; dx++) {
      const cx = Math.min(width - 1, Math.max(0, dx));
      const idx = rowOffset + cx * 3;
      rSum += src[idx];
      gSum += src[idx + 1];
      bSum += src[idx + 2];
    }

    for (let x = 0; x < width; x++) {
      const outIdx = rowOffset + x * 3;
      tmp[outIdx] = rSum / windowSize;
      tmp[outIdx + 1] = gSum / windowSize;
      tmp[outIdx + 2] = bSum / windowSize;

      const leftX = Math.max(0, x - radius);
      const rightX = Math.min(width - 1, x + radius + 1);
      const leftIdx = rowOffset + leftX * 3;
      const rightIdx = rowOffset + rightX * 3;

      rSum += src[rightIdx] - src[leftIdx];
      gSum += src[rightIdx + 1] - src[leftIdx + 1];
      bSum += src[rightIdx + 2] - src[leftIdx + 2];
    }
  }

  // Vertical pass
  for (let x = 0; x < width; x++) {
    let rSum = 0;
    let gSum = 0;
    let bSum = 0;

    for (let dy = -radius; dy <= radius; dy++) {
      const cy = Math.min(height - 1, Math.max(0, dy));
      const idx = (cy * width + x) * 3;
      rSum += tmp[idx];
      gSum += tmp[idx + 1];
      bSum += tmp[idx + 2];
    }

    for (let y = 0; y < height; y++) {
      const outIdx = (y * width + x) * 3;
      dst[outIdx] = rSum / windowSize;
      dst[outIdx + 1] = gSum / windowSize;
      dst[outIdx + 2] = bSum / windowSize;

      const topY = Math.max(0, y - radius);
      const bottomY = Math.min(height - 1, y + radius + 1);
      const topIdx = (topY * width + x) * 3;
      const bottomIdx = (bottomY * width + x) * 3;

      rSum += tmp[bottomIdx] - tmp[topIdx];
      gSum += tmp[bottomIdx + 1] - tmp[topIdx + 1];
      bSum += tmp[bottomIdx + 2] - tmp[topIdx + 2];
    }
  }
}

/**
 * Estimates the local lighting/shadow surface by downsampling the image,
 * running three box-blur passes (approximating a wide Gaussian blur), and
 * bilinearly upsampling back to full resolution.
 */
function estimateIlluminationMap(rgbaData, width, height) {
  // Downsample factor keeps the blur fast (~5-15ms even on 2000px scans).
  const scale = Math.max(1, Math.floor(Math.max(width, height) / 250));
  const sw = Math.max(1, Math.ceil(width / scale));
  const sh = Math.max(1, Math.ceil(height / scale));

  const smallA = new Float32Array(sw * sh * 3);
  const smallB = new Float32Array(sw * sh * 3);
  const counts = new Uint32Array(sw * sh);

  // Average-pool pixels into the downsampled grid.
  for (let y = 0; y < height; y++) {
    const sy = Math.min(sh - 1, Math.floor(y / scale));
    for (let x = 0; x < width; x++) {
      const sx = Math.min(sw - 1, Math.floor(x / scale));
      const srcIdx = (y * width + x) * 4;
      const dstCell = sy * sw + sx;
      const dstIdx = dstCell * 3;

      smallA[dstIdx] += rgbaData[srcIdx];
      smallA[dstIdx + 1] += rgbaData[srcIdx + 1];
      smallA[dstIdx + 2] += rgbaData[srcIdx + 2];
      counts[dstCell] += 1;
    }
  }

  for (let i = 0; i < sw * sh; i++) {
    const c = counts[i] || 1;
    smallA[i * 3] /= c;
    smallA[i * 3 + 1] /= c;
    smallA[i * 3 + 2] /= c;
  }

  // Three passes of box blur approximate a smooth Gaussian illumination surface.
  const blurRadius = Math.max(4, Math.round(Math.max(sw, sh) * 0.045));
  boxBlurRGB(smallA, smallB, sw, sh, blurRadius);
  boxBlurRGB(smallB, smallA, sw, sh, blurRadius);
  boxBlurRGB(smallA, smallB, sw, sh, blurRadius);

  // Bilinearly upsample the blurred illumination map back to (width x height).
  const illumination = new Float32Array(width * height * 3);
  for (let y = 0; y < height; y++) {
    const fy = (y / height) * (sh - 1);
    const y0 = Math.floor(fy);
    const y1 = Math.min(sh - 1, y0 + 1);
    const wy = fy - y0;

    for (let x = 0; x < width; x++) {
      const fx = (x / width) * (sw - 1);
      const x0 = Math.floor(fx);
      const x1 = Math.min(sw - 1, x0 + 1);
      const wx = fx - x0;

      const i00 = (y0 * sw + x0) * 3;
      const i10 = (y0 * sw + x1) * 3;
      const i01 = (y1 * sw + x0) * 3;
      const i11 = (y1 * sw + x1) * 3;
      const outIdx = (y * width + x) * 3;

      for (let c = 0; c < 3; c++) {
        const top = smallB[i00 + c] * (1 - wx) + smallB[i10 + c] * wx;
        const bottom = smallB[i01 + c] * (1 - wx) + smallB[i11 + c] * wx;
        illumination[outIdx + c] = top * (1 - wy) + bottom * wy;
      }
    }
  }

  return illumination;
}

/**
 * Extracts raw ImageData from a loaded HTMLImageElement once so live slider
 * updates can reuse the precomputed illumination map without re-blurring.
 */
export function prepareDocumentBuffers(img) {
  const width = img.naturalWidth || img.width;
  const height = img.naturalHeight || img.height;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('Canvas 2D context is unavailable.');
  }

  ctx.drawImage(img, 0, 0, width, height);
  const sourceImageData = ctx.getImageData(0, 0, width, height);
  const illuminationMap = estimateIlluminationMap(
    sourceImageData.data,
    width,
    height
  );

  return {
    width,
    height,
    sourceImageData,
    illuminationMap,
  };
}

/**
 * Applies shadow division, paper whitening, and text contrast enhancement to
 * precomputed document buffers, returning a PNG Blob.
 *
 * @param {object} buffers - Output from prepareDocumentBuffers()
 * @param {object} options
 * @param {number} options.strength - Enhancement strength from 0 to 100
 * @param {'color'|'bw'} options.mode - Color preservation or Black & White
 */
export async function cleanDocumentFromBuffers(
  buffers,
  { strength = 65, mode = 'color' }
) {
  const { width, height, sourceImageData, illuminationMap } = buffers;
  const src = sourceImageData.data;

  const outputCanvas = document.createElement('canvas');
  outputCanvas.width = width;
  outputCanvas.height = height;
  const ctx = outputCanvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is unavailable.');
  }

  const outImageData = ctx.createImageData(width, height);
  const dst = outImageData.data;

  // Normalize strength to [0, 1].
  const t = Math.min(1, Math.max(0, strength / 100));

  // Shadow removal weight and levels thresholds scale smoothly with strength.
  const shadowBlend = t;
  const whitePoint = 255 - t * 48; // Pixels brighter than whitePoint snap to 255
  const blackPoint = t * 42; // Dark ink below blackPoint deepens toward 0
  const levelSpan = Math.max(1, whitePoint - blackPoint);
  const gamma = 1 + t * 0.45; // Mild gamma boost sharpens midtone text ink

  for (let i = 0; i < width * height; i++) {
    const pxIdx = i * 4;
    const mapIdx = i * 3;

    const r = src[pxIdx];
    const g = src[pxIdx + 1];
    const b = src[pxIdx + 2];
    const a = src[pxIdx + 3];

    // Step 1: Divide original pixel by blurred illumination copy to cancel
    // shadows, gradients, and warm/cool lighting casts.
    const bgR = Math.max(12, illuminationMap[mapIdx]);
    const bgG = Math.max(12, illuminationMap[mapIdx + 1]);
    const bgB = Math.max(12, illuminationMap[mapIdx + 2]);

    const divR = Math.min(255, (r / bgR) * 255);
    const divG = Math.min(255, (g / bgG) * 255);
    const divB = Math.min(255, (b / bgB) * 255);

    // Blend between original and shadow-removed pixel based on Strength.
    let nr = r + (divR - r) * shadowBlend;
    let ng = g + (divG - g) * shadowBlend;
    let nb = b + (divB - b) * shadowBlend;

    if (mode === 'bw') {
      // Step 2a (B&W): Convert to perceptual luminance, whiten paper, boost contrast.
      const lum = 0.299 * nr + 0.587 * ng + 0.114 * nb;
      const stretched = Math.min(1, Math.max(0, (lum - blackPoint) / levelSpan));
      const contrasted = Math.pow(stretched, gamma) * 255;
      dst[pxIdx] = contrasted;
      dst[pxIdx + 1] = contrasted;
      dst[pxIdx + 2] = contrasted;
    } else {
      // Step 2b (Color): Apply the same paper-whitening & ink-contrast curve
      // per channel so paper turns crisp white while colored inks stay legible.
      const sr = Math.min(1, Math.max(0, (nr - blackPoint) / levelSpan));
      const sg = Math.min(1, Math.max(0, (ng - blackPoint) / levelSpan));
      const sb = Math.min(1, Math.max(0, (nb - blackPoint) / levelSpan));

      dst[pxIdx] = Math.pow(sr, gamma) * 255;
      dst[pxIdx + 1] = Math.pow(sg, gamma) * 255;
      dst[pxIdx + 2] = Math.pow(sb, gamma) * 255;
    }

    dst[pxIdx + 3] = a;
  }

  ctx.putImageData(outImageData, 0, 0);

  return new Promise((resolve, reject) => {
    outputCanvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to encode cleaned document PNG.'));
    }, 'image/png');
  });
}
