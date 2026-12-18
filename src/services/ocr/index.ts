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

export async function recognizeImage(
  input: File | HTMLCanvasElement | HTMLImageElement,
  options: OcrOptions = {}
): Promise<OcrPageResult> {
  const lang = options.lang || DEFAULT_LANG;
  const canvas =
    input instanceof HTMLCanvasElement
      ? input
      : await preprocessCanvasElement(input, {});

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

export async function recognizePdf(file: File, options: OcrOptions = {}): Promise<OcrPageResult> {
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
      lang: options.lang || DEFAULT_LANG,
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

    const processed = await preprocessCanvasElement(canvas, {});
    options.onProgress?.({
      status: "recognizing text",
      progress: Math.round(((i - 1) / total) * 100),
    });
    const result = await Tesseract.recognize(processed, options.lang || DEFAULT_LANG);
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
    lang: options.lang || DEFAULT_LANG,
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

