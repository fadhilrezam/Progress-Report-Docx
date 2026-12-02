import { QUALITY_PRESETS, resolveFitMode } from './layout.js';

function fileToImage(fileOrBlob) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(fileOrBlob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error(`File bukan gambar yang valid: ${fileOrBlob.name || 'gambar'}`));
    };
    img.src = objectUrl;
  });
}

function renderResizedToCanvas(img, maxEdge, fillWhite = true) {
  const srcW = Math.max(1, img.naturalWidth || 1);
  const srcH = Math.max(1, img.naturalHeight || 1);
  let outW = srcW;
  let outH = srcH;
  if (Math.max(srcW, srcH) > maxEdge) {
    if (srcW >= srcH) {
      outH = Math.max(1, Math.round((srcH * maxEdge) / srcW));
      outW = maxEdge;
    } else {
      outW = Math.max(1, Math.round((srcW * maxEdge) / srcH));
      outH = maxEdge;
    }
  }
  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (fillWhite) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, outW, outH);
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, outW, outH);
  return { canvas, width: outW, height: outH };
}

function canvasToBlob(canvas, mime, quality) {
  return new Promise((resolve) => canvas.toBlob(resolve, mime, quality));
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal memproses gambar'));
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(blob);
  });
}

/**
 * Loads a photo File into a memory-efficient pair:
 * - working copy normalized to Word Print 220 ppi standard (max 1450px, enough for full-row F4 @ 220 ppi)
 * - lightweight thumbnail ObjectURL (max 420px JPEG) for instant 60fps UI & live preview
 */
export async function loadPhotoFileOptimized(file) {
  const img = await fileToImage(file);

  // Uniform 220 ppi print working copy (167mm full-row F4 @ 220 ppi ≈ 1446px)
  const work = renderResizedToCanvas(img, 1450, true);
  const workBlob = await canvasToBlob(work.canvas, 'image/jpeg', 0.86);
  const dataUrl = await blobToDataUrl(workBlob);

  // Tiny thumbnail for editor & live preview (<25 KB, zero base64 DOM bloat)
  const thumb = renderResizedToCanvas(img, 420, true);
  const thumbBlob = await canvasToBlob(thumb.canvas, 'image/jpeg', 0.78);
  const thumbUrl = URL.createObjectURL(thumbBlob);

  return {
    dataUrl,
    thumbUrl,
    naturalWidth: work.width,
    naturalHeight: work.height,
  };
}

/**
 * Creates a fast ObjectURL thumbnail from an existing dataUrl (used when restoring drafts).
 */
export async function createThumbUrlFromDataUrl(dataUrl) {
  try {
    const img = await loadImageElement(dataUrl);
    const thumb = renderResizedToCanvas(img, 420, true);
    const thumbBlob = await canvasToBlob(thumb.canvas, 'image/jpeg', 0.78);
    return URL.createObjectURL(thumbBlob);
  } catch {
    return dataUrl;
  }
}

/**
 * Loads a logo File/Blob while preserving PNG transparency.
 */
export function loadImageFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(`Gagal membaca file: ${file.name || 'gambar'}`));
    reader.onload = () => {
      const dataUrl = reader.result;
      const img = new Image();
      img.onload = () => {
        resolve({
          dataUrl,
          naturalWidth: img.naturalWidth,
          naturalHeight: img.naturalHeight,
        });
      };
      img.onerror = () => reject(new Error(`File bukan gambar yang valid: ${file.name || 'gambar'}`));
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gagal memuat gambar untuk diproses'));
    img.src = src;
  });
}

/**
 * Renders a photo with rotation, crop/fit mode, and JPEG compression for embedding in .docx.
 * Returns Uint8Array JPEG buffer plus exact display dimensions in mm.
 */
export async function processPhotoForDocx(photo, options) {
  const { boxWidthMm, boxHeightMm, defaultFitMode, qualityKey } = options;
  const preset = QUALITY_PRESETS[qualityKey] || QUALITY_PRESETS.standard;
  const mode = resolveFitMode(photo.fitMode, defaultFitMode);
  const rotation = ((photo.rotation || 0) % 360 + 360) % 360;

  const img = await loadImageElement(photo.dataUrl);

  // Step 1: Rotate onto an intermediate canvas if needed
  const isRightAngle = rotation === 90 || rotation === 270;
  const rotW = isRightAngle ? img.naturalHeight : img.naturalWidth;
  const rotH = isRightAngle ? img.naturalWidth : img.naturalHeight;

  const rotatedCanvas = document.createElement('canvas');
  rotatedCanvas.width = rotW;
  rotatedCanvas.height = rotH;
  const rCtx = rotatedCanvas.getContext('2d');
  rCtx.fillStyle = '#FFFFFF';
  rCtx.fillRect(0, 0, rotW, rotH);
  rCtx.translate(rotW / 2, rotH / 2);
  rCtx.rotate((rotation * Math.PI) / 180);
  rCtx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);

  // Step 2: Compute exact Word print-standard pixel canvas (e.g. 220 ppi = 220 / 25.4 px/mm)
  // so every photo cell in the Word document has uniform resolution and exact dimensions
  const boxRatio = boxWidthMm / boxHeightMm;
  const srcRatio = rotW / rotH;
  const pxPerMm = (preset.ppi || 220) / 25.4;

  const canvasW = Math.max(1, Math.round(boxWidthMm * pxPerMm));
  const canvasH = Math.max(1, Math.round(boxHeightMm * pxPerMm));

  const outCanvas = document.createElement('canvas');
  outCanvas.width = canvasW;
  outCanvas.height = canvasH;
  const outCtx = outCanvas.getContext('2d');
  outCtx.fillStyle = '#FFFFFF';
  outCtx.fillRect(0, 0, canvasW, canvasH);
  outCtx.imageSmoothingEnabled = true;
  outCtx.imageSmoothingQuality = 'high';

  if (mode === 'crop') {
    // Center-crop to fill the uniform box
    let sx = 0;
    let sy = 0;
    let sw = rotW;
    let sh = rotH;
    if (srcRatio > boxRatio) {
      sw = Math.round(rotH * boxRatio);
      sx = Math.round((rotW - sw) / 2);
    } else if (srcRatio < boxRatio) {
      sh = Math.round(rotW / boxRatio);
      sy = Math.round((rotH - sh) / 2);
    }
    outCtx.drawImage(rotatedCanvas, sx, sy, sw, sh, 0, 0, canvasW, canvasH);
  } else if (mode === 'stretch') {
    // Fill exact box without cropping
    outCtx.drawImage(rotatedCanvas, 0, 0, rotW, rotH, 0, 0, canvasW, canvasH);
  } else {
    // Default: 'fit' (contain proportionally without cropping, centered in uniform white frame)
    let drawW = canvasW;
    let drawH = canvasH;
    if (srcRatio > boxRatio) {
      drawW = canvasW;
      drawH = Math.round(canvasW / srcRatio);
    } else {
      drawH = canvasH;
      drawW = Math.round(canvasH * srcRatio);
    }
    const dx = Math.round((canvasW - drawW) / 2);
    const dy = Math.round((canvasH - drawH) / 2);
    outCtx.drawImage(rotatedCanvas, 0, 0, rotW, rotH, dx, dy, drawW, drawH);
  }

  const blob = await new Promise((resolve) =>
    outCanvas.toBlob(resolve, 'image/jpeg', preset.jpegQuality)
  );
  const arrayBuffer = await blob.arrayBuffer();

  return {
    data: new Uint8Array(arrayBuffer),
    displayWidthMm: boxWidthMm,
    displayHeightMm: boxHeightMm,
  };
}

/**
 * Converts a logo dataUrl (PNG/JPG/WebP/SVG) into a crisp transparent PNG Uint8Array
 * sized proportionally to targetHeightMm (and capped at maxWidthMm) for Word header embedding.
 */
export async function processLogoForDocx(dataUrl, targetHeightMm = 13, maxWidthMm = 28) {
  const img = await loadImageElement(dataUrl);
  const srcW = Math.max(1, img.naturalWidth || 100);
  const srcH = Math.max(1, img.naturalHeight || 100);
  const ratio = srcW / srcH;

  let displayHeightMm = Math.max(6, Math.min(28, Number(targetHeightMm) || 13));
  let displayWidthMm = displayHeightMm * ratio;

  if (displayWidthMm > maxWidthMm) {
    displayWidthMm = maxWidthMm;
    displayHeightMm = displayWidthMm / ratio;
  }

  // Render at ~300 DPI for crisp print logo while preserving transparency
  const pxPerMm = 300 / 25.4;
  const outW = Math.max(16, Math.min(800, Math.round(displayWidthMm * pxPerMm)));
  const outH = Math.max(16, Math.min(800, Math.round(displayHeightMm * pxPerMm)));

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, outW, outH);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, outW, outH);

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  const arrayBuffer = await blob.arrayBuffer();

  return {
    data: new Uint8Array(arrayBuffer),
    displayWidthMm,
    displayHeightMm,
  };
}

