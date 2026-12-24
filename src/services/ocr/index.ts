import Tesseract from "tesseract.js";
import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy } from "pdfjs-dist";

// Pracownik pdf.js udostępniony z public/ (kopiowany przez skrypt postinstall).
GlobalWorkerOptions.workerSrc = `${import.meta.env.BASE_URL}pdf.worker.min.mjs`;

export type DocumentCategory =
  | "Wydatek"
  | "Paragon"
  | "Dokument"
  | "Rachunek"
  | "Przychód"
  | "Oszczędność"
  | "Dług";

export type Confidence = "high" | "medium" | "low";

export interface OcrProgress {
  status: string;
  progress: number; // 0-100
}

export interface OcrOptions {
  lang?: string;
  onProgress?: (p: OcrProgress) => void;
  forceOcr?: boolean;
}

export interface OcrPageResult {
  text: string;
  pages: number;
  source: "ocr" | "text-layer";
  lang: string;
  variant?: string;
  orientation?: number;
  words?: any[];
  blocks?: any[];
  lines?: any[];
  paragraphs?: any[];
}

export interface ReceiptItem {
  name: string;
  quantity?: number;
  unitPrice?: number;
  lineTotal?: number;
  vatRate?: string;
  needsReview: boolean;
}

export interface ReceiptOcrResult extends OcrPageResult {
  store?: string;
  address?: string;
  nip?: string;
  documentNumber?: string;
  cashRegister?: string;
  cashier?: string;
  fiscalNumber?: string;
  date?: string; // ISO YYYY-MM-DD
  time?: string;
  items: ReceiptItem[];
  total?: number;
  subtotal?: number;
  vatTotal?: number;
  vatRate?: string;
  paymentMethod?: string;
  needsReview: string[]; // pola wymagające recenzji użytkownika
  checks: Array<{ ok: boolean; message: string }>;
}

const DEFAULT_LANG = "pol";

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Nie udało się wczytać obrazu."));
    };
    img.src = url;
  });
}

export async function preprocessImage(
  file: File,
  opts: { maxWidth?: number; minWidth?: number; contrast?: number } = {}
): Promise<HTMLCanvasElement> {
  const img = await loadImageElement(file);
  return preprocessCanvasElement(img, opts);
}

export async function preprocessCanvasElement(
  el: HTMLImageElement | HTMLCanvasElement,
  opts: { maxWidth?: number; minWidth?: number; contrast?: number } = {}
): Promise<HTMLCanvasElement> {
  const { maxWidth = 1600, minWidth = 900, contrast = 1.25 } = opts;
  let srcW = el instanceof HTMLImageElement ? el.naturalWidth : el.width;
  let srcH = el instanceof HTMLImageElement ? el.naturalHeight : el.height;
  if (!srcW || !srcH) {
    srcW = el.width || 800;
    srcH = el.height || 600;
  }

  let scale = 1;
  if (srcW > maxWidth) scale = maxWidth / srcW;
  if (srcW * scale < minWidth) scale = minWidth / srcW;

  const w = Math.max(1, Math.round(srcW * scale));
  const h = Math.max(1, Math.round(srcH * scale));

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  ctx.drawImage(el as CanvasImageSource, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h);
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

function toCanvas(el: HTMLImageElement | HTMLCanvasElement): HTMLCanvasElement {
  if (el instanceof HTMLCanvasElement) return el;
  const c = document.createElement("canvas");
  c.width = el.naturalWidth || el.width || 800;
  c.height = el.naturalHeight || el.height || 600;
  const ctx = c.getContext("2d");
  if (!ctx) return c;
  ctx.drawImage(el, 0, 0);
  return c;
}

function getPixels(canvas: HTMLCanvasElement): ImageData {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Brak kontekstu canvas");
  return ctx.getImageData(0, 0, canvas.width, canvas.height);
}

function putPixels(canvas: HTMLCanvasElement, imgData: ImageData): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.putImageData(imgData, 0, 0);
}

function threshold(canvas: HTMLCanvasElement, thresh: number = 140): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = canvas.width;
  c.height = canvas.height;
  const ctx = c.getContext("2d");
  if (!ctx) return canvas;
  ctx.drawImage(canvas, 0, 0);
  const imgData = getPixels(c);
  const data = imgData.data;
  for (let i = 0; i < data.length; i += 4) {
    const gray = (data[i] + data[i + 1] + data[i + 2]) / 3;
    const v = gray > thresh ? 255 : 0;
    data[i] = v;
    data[i + 1] = v;
    data[i + 2] = v;
  }
  putPixels(c, imgData);
  return c;
}

function denoise(canvas: HTMLCanvasElement): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = canvas.width;
  c.height = canvas.height;
  const ctx = c.getContext("2d");
  if (!ctx) return canvas;
  ctx.drawImage(canvas, 0, 0);
  const src = getPixels(c);
  const dst = ctx.createImageData(canvas.width, canvas.height);
  const w = canvas.width;
  const h = canvas.height;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const window: number[] = [];
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const i = ((y + dy) * w + (x + dx)) * 4;
          window.push((dataValue(src, i) + dataValue(src, i + 1) + dataValue(src, i + 2)) / 3);
        }
      }
      window.sort((a, b) => a - b);
      const median = window[4];
      const idx = (y * w + x) * 4;
      dst.data[idx] = median;
      dst.data[idx + 1] = median;
      dst.data[idx + 2] = median;
      dst.data[idx + 3] = src.data[idx + 3];
    }
  }
  for (let i = 0; i < src.data.length; i++) {
    if (i % 4 === 3) dst.data[i] = src.data[i];
    else if (dst.data[i] === 0) dst.data[i] = src.data[i];
  }
  ctx.putImageData(dst, 0, 0);
  return c;
}

function dataValue(data: Uint8ClampedArray, i: number): number {
  return i >= 0 && i < data.length ? data[i] : 0;
}

function sharpen(canvas: HTMLCanvasElement): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = canvas.width;
  c.height = canvas.height;
  const ctx = c.getContext("2d");
  if (!ctx) return canvas;
  ctx.drawImage(canvas, 0, 0);
  const src = getPixels(c);
  const dst = ctx.createImageData(canvas.width, canvas.height);
  const w = canvas.width;
  const h = canvas.height;
  const kernel = [0, -1, 0, -1, 5, -1, 0, -1, 0];
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      for (let ch = 0; ch < 3; ch++) {
        let val = 0;
        for (let ky = -1; ky <= 1; ky++) {
          for (let kx = -1; kx <= 1; kx++) {
            const i = ((y + ky) * w + (x + kx)) * 4 + ch;
            val += src.data[i] * kernel[(ky + 1) * 3 + (kx + 1)];
          }
        }
        const idx = (y * w + x) * 4 + ch;
        dst.data[idx] = Math.min(255, Math.max(0, val));
      }
      dst.data[(y * w + x) * 4 + 3] = src.data[(y * w + x) * 4 + 3];
    }
  }
  for (let i = 0; i < src.data.length; i += 4) {
    dst.data[i + 3] = src.data[i + 3];
  }
  ctx.putImageData(dst, 0, 0);
  return c;
}

export interface ImageVariant {
  name: string;
  canvas: HTMLCanvasElement;
  score: number;
}

export function generateImageVariants(canvas: HTMLCanvasElement): ImageVariant[] {
  const variants: ImageVariant[] = [];
  const base = toGrayscaleContrast(canvas, 1.25);
  variants.push({ name: "szarość+kontrast", canvas: base, score: 1 });
  const denoised = denoise(base);
  variants.push({ name: "szumy+kontrast", canvas: denoised, score: 1 });
  const sharpened = sharpen(denoised);
  variants.push({ name: "ostry+szumy+kontrast", canvas: sharpened, score: 2 });
  variants.push({ name: "progowanie 150", canvas: threshold(sharpened, 150), score: 2 });
  variants.push({ name: "progowanie 110", canvas: threshold(sharpened, 110), score: 1 });
  variants.push({ name: "wysoki kontrast", canvas: toGrayscaleContrast(canvas, 1.8), score: 1 });
  return variants;
}

export function scoreVariant(canvas: HTMLCanvasElement): number {
  const ctx = canvas.getContext("2d");
  if (!ctx) return 0;
  const imgData = getPixels(canvas);
  const data = imgData.data;
  const w = canvas.width;
  const h = canvas.height;
  let dark = 0;
  let bright = 0;
  for (let i = 0; i < data.length; i += 4) {
    const gray = (data[i] + data[i + 1] + data[i + 2]) / 3;
    if (gray < 100) dark++;
    else if (gray > 200) bright++;
  }
  const total = w * h;
  const darkRatio = dark / total;
  const brightRatio = bright / total;
  let score = 0;
  if (darkRatio > 0.05 && darkRatio < 0.45) score += 2;
  if (brightRatio > 0.3 && brightRatio < 0.85) score += 2;
  if (Math.abs(darkRatio - brightRatio) < 0.6) score += 1;
  return score;
}

export function rotateCanvas(canvas: HTMLCanvasElement, degrees: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  const deg = ((degrees % 360) + 360) % 360;
  if (deg === 90 || deg === 270) {
    c.width = canvas.height;
    c.height = canvas.width;
  } else {
    c.width = canvas.width;
    c.height = canvas.height;
  }
  const ctx = c.getContext("2d");
  if (!ctx) return c;
  if (deg === 90) {
    ctx.translate(canvas.height, 0);
    ctx.rotate((Math.PI / 180) * 90);
  } else if (deg === 180) {
    ctx.translate(canvas.width, canvas.height);
    ctx.rotate((Math.PI / 180) * 180);
  } else if (deg === 270) {
    ctx.translate(0, canvas.width);
    ctx.rotate((Math.PI / 180) * 270);
  }
  ctx.drawImage(canvas, 0, 0);
  return c;
}

export function detectOrientation(canvas: HTMLCanvasElement): number {
  const w = canvas.width;
  const h = canvas.height;
  if (w < h) return 0;
  if (w > h * 1.6) return 90;
  return 0;
}

export async function prepareOcrCanvas(
  file: File
): Promise<{ canvas: HTMLCanvasElement; variant: string; orientation: number }> {
  const img = await loadImageElement(file);
  let canvas = toCanvas(img);
  const orientation = detectOrientation(canvas);
  if (orientation !== 0) {
    canvas = rotateCanvas(canvas, orientation);
  }
  const scaled = await preprocessCanvasElement(canvas, { maxWidth: 1800, minWidth: 1000, contrast: 1.3 });
  canvas = scaled;
  const variants = generateImageVariants(canvas);
  let best = variants[0];
  let bestScore = scoreVariant(best.canvas);
  for (const v of variants) {
    const s = scoreVariant(v.canvas);
    if (s > bestScore) {
      bestScore = s;
      best = v;
    }
  }
  return { canvas: best.canvas, variant: best.name, orientation };
}

function toGrayscaleContrast(canvas: HTMLCanvasElement, contrast: number = 1.3): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = canvas.width;
  c.height = canvas.height;
  const ctx = c.getContext("2d");
  if (!ctx) return canvas;
  ctx.drawImage(canvas, 0, 0);
  const imgData = getPixels(c);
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
  putPixels(c, imgData);
  return c;
}

export async function recognizeImage(
  input: File | HTMLCanvasElement | HTMLImageElement,
  options: OcrOptions = {}
): Promise<OcrPageResult & { variant?: string; orientation?: number }> {
  const lang = options.lang || "pol+eng";
  let canvas: HTMLCanvasElement;
  let variant = "";
  let orientation = 0;

  if (input instanceof File) {
    const prepared = await prepareOcrCanvas(input);
    canvas = prepared.canvas;
    variant = prepared.variant;
    orientation = prepared.orientation;
  } else if (input instanceof HTMLCanvasElement) {
    canvas = input;
  } else {
    canvas = await preprocessCanvasElement(input, {});
  }

  const result = await Tesseract.recognize(canvas, lang, {
    logger: (m: any) => {
      if (!options.onProgress) return;
      if (m.status === "recognizing text" || m.status === "loading..." || m.status === "reading...") {
        options.onProgress({
          status: m.status,
          progress: Math.round((m.progress || 0) * 100),
        });
      }
    },
  });

  return {
    text: result.data.text || "",
    pages: 1,
    source: "ocr",
    lang,
    variant,
    orientation,
    ...(result.data as any),
  };
}

export async function extractPdfText(file: File): Promise<{
  text: string;
  pages: number;
  hasTextLayer: boolean;
}> {
  const arrayBuffer = await file.arrayBuffer();
  const doc: PDFDocumentProxy = await getDocument({ data: arrayBuffer }).promise;
  const parts: string[] = [];
  let hasText = false;
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const strings = (content.items as any[])
      .map((it) => it.str)
      .filter((s: any) => typeof s === "string" && s.trim().length > 0);
    const pageText = strings.join(" ");
    if (pageText.trim().length > 0) hasText = true;
    parts.push(`--- Strona ${i} ---\n${pageText}`);
    await sleep(0);
  }
  return { text: parts.join("\n\n"), pages: doc.numPages, hasTextLayer: hasText };
}

export async function recognizePdf(file: File, options: OcrOptions = {}): Promise<OcrPageResult & { variant?: string; orientation?: number }> {
  const lang = options.lang || "pol+eng";
  let textLayer: { text: string; pages: number; hasTextLayer: boolean } = {
    text: "",
    pages: 0,
    hasTextLayer: false,
  };
  try {
    textLayer = await extractPdfText(file);
  } catch {
    textLayer = { text: "", pages: 0, hasTextLayer: false };
  }

  if (!options.forceOcr && textLayer.hasTextLayer && textLayer.text.trim().length > 30) {
    return {
      text: textLayer.text,
      pages: textLayer.pages,
      source: "text-layer",
      lang,
    };
  }

  const arrayBuffer = await file.arrayBuffer();
  const doc: PDFDocumentProxy = await getDocument({ data: arrayBuffer }).promise;
  const parts: string[] = [];
  const total = doc.numPages;

  for (let i = 1; i <= total; i++) {
    const page = await doc.getPage(i);
    const viewport = page.getViewport({ scale: 2.0 });
    const canvas = document.createElement("canvas");
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Nie można utworzyć kontekstu canvas dla strony PDF.");
    await page.render({ canvasContext: ctx, viewport }).promise;

    const processed = await preprocessCanvasElement(canvas, { maxWidth: 1800, minWidth: 1000, contrast: 1.3 });
    options.onProgress?.({
      status: "recognizing text",
      progress: Math.round(((i - 1) / total) * 100),
    });
    const result = await Tesseract.recognize(processed, lang);
    parts.push(`--- Strona ${i} ---\n${result.data.text || ""}`);
    options.onProgress?.({
      status: "recognizing text",
      progress: Math.round((i / total) * 100),
    });
    await sleep(0);
  }

  return {
    text: parts.join("\n\n"),
    pages: total,
    source: "ocr",
    lang,
  };
}

export { parseReceipt } from "./parseReceipt";
export { classifyDocument, type DocumentCategory } from "./classify";

export async function recognizeFile(file: File, options: OcrOptions = {}): Promise<OcrPageResult> {
  if (file.type === "application/pdf") return recognizePdf(file, options);
  if (file.type.startsWith("image/")) {
    const canvas = await preprocessImage(file, {});
    return recognizeImage(canvas, options);
  }
  throw new Error("Nieobsługiwany format pliku: " + file.type);
}

