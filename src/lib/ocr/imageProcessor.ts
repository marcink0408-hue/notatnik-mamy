// Notatnik Mamy – lokalna optymalizacja zdjęć przed wysłaniem do OCR.space.
// Wszystkie operacje wykonuje się w przeglądarce (canvas), plik oryginalny pozostaje niezmieniony.

export interface ImageOptimizationProgress {
  stage: "przygotowanie" | "optymalizacja" | "wysyłanie" | "analiza" | "gotowe";
  message: string;
  percent: number;
}

function getExifOrientation(dataView: DataView): number | null {
  if (dataView.getUint32(0, false) !== 0xffd8) return null;
  let offset = 2;
  while (offset < dataView.byteLength - 2) {
    const marker = dataView.getUint16(offset, false);
    offset += 2;
    if (marker === 0xff01) break;
    const length = dataView.getUint16(offset, false);
    offset += length;
  }
  if (offset >= dataView.byteLength) return null;

  const littleEndian = dataView.getUint16(offset, false) === 0x4949;
  const tiffOffset = offset + 8;
  const firstOffset = dataView.getUint32(tiffOffset, littleEndian);
  const ifdOffset = tiffOffset + firstOffset;
  const numEntries = dataView.getUint16(ifdOffset, littleEndian);

  for (let i = 0; i < numEntries; i++) {
    const entryOffset = ifdOffset + 2 + i * 12;
    const tag = dataView.getUint16(entryOffset, littleEndian);
    if (tag === 0x0112) {
      return dataView.getUint16(entryOffset + 8, littleEndian);
    }
  }
  return null;
}

async function readFileAsArrayBuffer(file: File): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(new Error("Nie udało się odczytać pliku."));
    reader.readAsArrayBuffer(file);
  });
}

async function loadImageWithExifOrientation(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Nie udało się wczytać obrazu."));
    };
    img.src = url;
  });
}

function drawImageWithOrientation(
  canvas: HTMLCanvasElement,
  img: HTMLImageElement,
  orientation: number
): void {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return;
  const { naturalWidth: w, naturalHeight: h } = img;
  const needsSwap = orientation === 5 || orientation === 6 || orientation === 7 || orientation === 8;

  if (needsSwap) {
    canvas.width = h;
    canvas.height = w;
  } else {
    canvas.width = w;
    canvas.height = h;
  }

  switch (orientation) {
    case 2:
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
      break;
    case 3:
      ctx.translate(w, h);
      ctx.rotate(Math.PI);
      break;
    case 4:
      ctx.translate(0, h);
      ctx.scale(1, -1);
      break;
    case 5:
      ctx.rotate(0.5 * Math.PI);
      ctx.scale(1, -1);
      break;
    case 6:
      ctx.rotate(0.5 * Math.PI);
      ctx.translate(0, -h);
      break;
    case 7:
      ctx.rotate(0.5 * Math.PI);
      ctx.translate(w, -h);
      ctx.scale(-1, 1);
      break;
    case 8:
      ctx.rotate(-0.5 * Math.PI);
      ctx.translate(-w, 0);
      break;
  }

  ctx.drawImage(img, 0, 0);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

function applyGrayscaleContrast(canvas: HTMLCanvasElement, contrast: number = 1.2): HTMLCanvasElement {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return canvas;
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imgData.data;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    let gray = 0.299 * r + 0.587 * g + 0.114 * b;
    gray = 128 + (gray - 128) * contrast;
    if (gray < 0) gray = 0;
    if (gray > 255) gray = 255;
    const v = Math.round(gray);
    data[i] = v;
    data[i + 1] = v;
    data[i + 2] = v;
  }
  ctx.putImageData(imgData, 0, 0);
  return canvas;
}

function reduceShadows(canvas: HTMLCanvasElement, strength: number = 0.25): HTMLCanvasElement {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return canvas;
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imgData.data;
  for (let i = 0; i < data.length; i += 4) {
    const gray = (data[i] + data[i + 1] + data[i + 2]) / 3;
    if (gray < 140) {
      const boost = (140 - gray) * strength;
      const v = Math.min(255, Math.round(gray + boost));
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
    }
  }
  ctx.putImageData(imgData, 0, 0);
  return canvas;
}

function scaleToMaxLongSide(canvas: HTMLCanvasElement, maxLongSide: number): HTMLCanvasElement {
  const { width: w, height: h } = canvas;
  const longSide = Math.max(w, h);
  if (longSide <= maxLongSide) return canvas;

  const scale = maxLongSide / longSide;
  const newW = Math.max(1, Math.round(w * scale));
  const newH = Math.max(1, Math.round(h * scale));

  const offscreen = document.createElement("canvas");
  offscreen.width = newW;
  offscreen.height = newH;
  const ctx = offscreen.getContext("2d", { willReadFrequently: true });
  if (!ctx) return canvas;
  ctx.drawImage(canvas, 0, 0, newW, newH);
  return offscreen;
}

async function compressToJpegUnderSize(
  canvas: HTMLCanvasElement,
  maxSizeBytes: number,
  onProgress?: (p: ImageOptimizationProgress) => void
): Promise<Blob> {
  let quality = 0.92;
  let currentCanvas: HTMLCanvasElement = canvas;
  let blob: Blob | null = null;

  for (let attempt = 0; attempt < 12; attempt++) {
    blob = await new Promise<Blob | null>((resolve) => {
      currentCanvas.toBlob((b) => resolve(b), "image/jpeg", quality);
    });

    if (!blob) throw new Error("Nie udało się skompresować obrazu.");

    if (blob.size <= maxSizeBytes) {
      if (onProgress) {
        onProgress({ stage: "optymalizacja", message: `Skompresowano do ${Math.round(blob.size / 1024)} KB`, percent: 85 });
      }
      return blob;
    }

    quality *= 0.85;
    if (quality < 0.4) {
      const scale = 0.9;
      const newW = Math.max(400, Math.round(currentCanvas.width * scale));
      const newH = Math.max(300, Math.round(currentCanvas.height * scale));
      const smaller = document.createElement("canvas");
      smaller.width = newW;
      smaller.height = newH;
      const sCtx = smaller.getContext("2d", { willReadFrequently: true });
      if (!sCtx) throw new Error("Brak kontekstu canvas przy kompresji.");
      sCtx.drawImage(currentCanvas, 0, 0, newW, newH);
      currentCanvas = smaller;
      quality = 0.85;
    }

    if (onProgress) {
      onProgress({
        stage: "optymalizacja",
        message: `Optymalizacja rozmiaru (próba ${attempt + 1})…`,
        percent: 70 + Math.round((attempt / 12) * 15),
      });
    }
  }

  if (!blob) throw new Error("Nie udało się uzyskać obrazu poniżej limitu 1 MB.");
  return blob;
}

export async function optimizeImageForOcr(
  file: File,
  options: {
    maxSizeBytes?: number;
    maxLongSide?: number;
    onProgress?: (p: ImageOptimizationProgress) => void;
  } = {}
): Promise<Blob> {
  const { maxSizeBytes = 980 * 1024, maxLongSide = 2600, onProgress } = options;

  if (onProgress) {
    onProgress({ stage: "przygotowanie", message: "Wczytywanie zdjęcia…", percent: 5 });
  }

  const arrayBuffer = await readFileAsArrayBuffer(file);
  const dataView = new DataView(arrayBuffer);
  const orientation = getExifOrientation(dataView) || 1;

  const img = await loadImageWithExifOrientation(file);

  const canvas = document.createElement("canvas");
  drawImageWithOrientation(canvas, img, orientation);

  URL.revokeObjectURL(img.src as string);

  if (onProgress) {
    onProgress({ stage: "przygotowanie", message: "Poprawa orientacji EXIF…", percent: 20 });
  }

  const scaled = scaleToMaxLongSide(canvas, maxLongSide);

  const processed = applyGrayscaleContrast(scaled, 1.2);

  const shadowReduced = reduceShadows(processed, 0.25);

  if (onProgress) {
    onProgress({ stage: "optymalizacja", message: "Przetwarzanie obrazu (szarość, kontrast, cienie)…", percent: 55 });
  }

  const blob = await compressToJpegUnderSize(shadowReduced, maxSizeBytes, onProgress);

  if (onProgress) {
    onProgress({ stage: "optymalizacja", message: `Gotowe: ${Math.round(blob.size / 1024)} KB (< 1 MB)`, percent: 90 });
  }

  return blob;
}