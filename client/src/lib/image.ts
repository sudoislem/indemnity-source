const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_INPUT_BYTES = 20 * 1024 * 1024;
const MAX_OUTPUT_BYTES = 700 * 1024;
const DIMENSION_STEPS = [1600, 1280, 1024];
const QUALITY_STEPS = [0.82, 0.72, 0.62, 0.52, 0.42];

function loadBitmap(file: Blob): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === 'function') {
    return createImageBitmap(file, { imageOrientation: 'from-image' }).catch(async () => {
      const image = await loadImageElement(file);
      return image;
    });
  }
  return loadImageElement(file);
}

function loadImageElement(file: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('photoRead'));
    };
    image.src = url;
  });
}

function sourceSize(source: ImageBitmap | HTMLImageElement) {
  return {
    width: 'naturalWidth' in source ? source.naturalWidth : source.width,
    height: 'naturalHeight' in source ? source.naturalHeight : source.height
  };
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), type, quality);
  });
}

export function isAllowedPhoto(file: Pick<File, 'type'>): boolean {
  return ALLOWED_TYPES.includes(file.type);
}

export async function compressImage(file: File): Promise<File> {
  if (!ALLOWED_TYPES.includes(file.type)) {
    throw new Error('photoType');
  }
  if (file.size > MAX_INPUT_BYTES) {
    throw new Error('photoSize');
  }
  let source: ImageBitmap | HTMLImageElement;
  try {
    source = await loadBitmap(file);
  } catch {
    throw new Error('photoRead');
  }
  const original = sourceSize(source);
  if (!original.width || !original.height) {
    throw new Error('photoRead');
  }
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('photoRead');
  }
  let best: Blob | null = null;
  for (const maxDimension of DIMENSION_STEPS) {
    const scale = Math.min(1, maxDimension / Math.max(original.width, original.height));
    const width = Math.max(1, Math.round(original.width * scale));
    const height = Math.max(1, Math.round(original.height * scale));
    canvas.width = width;
    canvas.height = height;
    context.fillStyle = '#000000';
    context.fillRect(0, 0, width, height);
    context.imageSmoothingQuality = 'high';
    context.drawImage(source, 0, 0, width, height);
    for (const quality of QUALITY_STEPS) {
      const blob = await canvasToBlob(canvas, 'image/webp', quality);
      if (blob && (blob.type === 'image/webp' || blob.size > 0)) {
        const candidate = blob.type === 'image/webp' ? blob : await canvasToBlob(canvas, 'image/jpeg', quality);
        if (candidate && (!best || candidate.size < best.size)) {
          best = candidate;
        }
        if (candidate && candidate.size <= MAX_OUTPUT_BYTES) {
          best = candidate;
          break;
        }
      }
    }
    if (best && best.size <= MAX_OUTPUT_BYTES) {
      break;
    }
  }
  if ('close' in source && typeof source.close === 'function') {
    source.close();
  }
  if (!best) {
    throw new Error('photoRead');
  }
  if (best.size > MAX_OUTPUT_BYTES) {
    throw new Error('photoSize');
  }
  const extension = best.type === 'image/png' ? 'png' : 'webp';
  const baseName = (file.name || 'proof').replace(/\.[^.]+$/, '').slice(0, 40) || 'proof';
  return new File([best], `${baseName}.${extension}`, { type: best.type, lastModified: Date.now() });
}
