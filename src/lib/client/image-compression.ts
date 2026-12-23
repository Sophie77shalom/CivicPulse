export type CompressedPhoto = {
  dataUrl: string;
  bytes: number;
  width: number;
  height: number;
  mime: string;
};

type CompressOptions = {
  maxBytes?: number;
  maxEdge?: number;
};

const DEFAULT_MAX_BYTES = 100 * 1024;
const DEFAULT_MAX_EDGE = 1280;

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), type, quality);
  });
}

async function loadBitmap(file: File): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(file);
    } catch {
      /* fall through to <img> decoding */
    }
  }

  const url = URL.createObjectURL(file);
  try {
    return await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.decoding = "async";
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("That image could not be decoded."));
      image.src = url;
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Could not read the compressed image."));
    };
    reader.onerror = () => reject(reader.error ?? new Error("Could not read the compressed image."));
    reader.readAsDataURL(blob);
  });
}

/**
 * Resizes on a canvas, then steps quality (and finally dimensions) until the
 * encoded image fits the byte budget. Prefers WebP, falls back to JPEG.
 */
export async function compressImage(
  file: File,
  options: CompressOptions = {},
): Promise<CompressedPhoto> {
  if (typeof document === "undefined") {
    throw new Error("Image compression requires a browser.");
  }
  const maxBytes = options.maxBytes ?? DEFAULT_MAX_BYTES;
  const maxEdge = options.maxEdge ?? DEFAULT_MAX_EDGE;

  const source = await loadBitmap(file);
  try {
    const naturalWidth = source.width;
    const naturalHeight = source.height;
    const scale = Math.min(1, maxEdge / Math.max(naturalWidth, naturalHeight));
    let width = Math.max(1, Math.round(naturalWidth * scale));
    let height = Math.max(1, Math.round(naturalHeight * scale));

    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas drawing is unavailable in this browser.");

    let quality = 0.72;
    let blob: Blob | null = null;

    for (let attempt = 0; attempt < 8; attempt += 1) {
      canvas.width = width;
      canvas.height = height;
      context.clearRect(0, 0, width, height);
      context.drawImage(source, 0, 0, width, height);

      blob = await canvasToBlob(canvas, "image/webp", quality);
      if (!blob) blob = await canvasToBlob(canvas, "image/jpeg", quality);
      if (blob && blob.size <= maxBytes) break;

      if (quality > 0.4) {
        quality = Math.max(0.35, quality - 0.12);
      } else if (width > 480) {
        width = Math.max(360, Math.round(width * 0.8));
        height = Math.max(240, Math.round(height * 0.8));
        quality = 0.62;
      } else {
        break;
      }
    }

    if (!blob) throw new Error("This browser could not encode the photo.");
    const dataUrl = await blobToDataUrl(blob);
    return {
      dataUrl,
      bytes: blob.size,
      width,
      height,
      mime: blob.type || "image/jpeg",
    };
  } finally {
    if ("close" in source && typeof source.close === "function") {
      source.close();
    }
  }
}
