// Notatnik Mamy – inteligentne odczytujące PDF (pdf.ts).
// Lokalnie w przeglądarce: pdfjs-dist (warstwa tekstowa + renderowanie stron) + Tesseract.js (skany).
// Pełna obsługa PDF jako równorzędnej części centralnego importera dokumentów.

import Tesseract from "tesseract.js";
import {
  getDocument,
  GlobalWorkerOptions,
  type PDFDocumentProxy,
  type PDFPageProxy,
  type TextItem,
  type TextContent,
} from "pdfjs-dist";
import { prepareOcrCanvas, recognizeImage, OcrOptions } from "./index";

// Pracownik pdf.js z public/ (kopiowany przez skrypt postinstall).
GlobalWorkerOptions.workerSrc = `${import.meta.env.BASE_URL}pdf.worker.min.mjs`;

const POLISH_ENG = "pol+eng";

// ---------- Typy ----------

export type PdfPageReadResult = {
  pageIndex: number; // 0-based
  text: string;
  source: "text-layer" | "ocr";
  textItems: Array<{ str: string; dir: string; width: number; height: number; transform: number[] }>;
  hasMeaningfulText: boolean;
};

export type PdfReadResult = {
  file: File;
  pages: number;
  pageResults: PdfPageReadResult[];
  combinedText: string;
  hasAnyTextLayer: boolean;
  ocrPages: number[]; // indeksy stron, które wymagały OCR
};

export interface PdfReadOptions extends OcrOptions {
  minTextCharsPerPage?: number; // próg uznania strony za "małą ilość tekstu"
}

const DEFAULT_MIN_TEXT_CHARS = 30;

function normalizeText(s: string): string {
  return s
    .replace(/\u0000/g, "")
    .replace(/\u00ad/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function textItemsToText(content: TextContent): string {
  const items = (content.items as unknown as TextItem[]);
  const strings = items
    .map((it) => (typeof it.str === "string" ? it.str : ""))
    .filter((s) => s.trim().length > 0);
  return strings.join(" ");
}

function isPageMeaningful(text: string, minChars: number): boolean {
  const t = (text || "").trim();
  if (t.length === 0) return false;
  // Odrzucamy strony, na których tekst to tylko pojedyncze znaki/resztki OCR-page artefacts
  const letters = t.replace(/[^a-ząćęłńóśźżA-ZĄĆĘŁŃÓŚŹŻ0-9]/g, "");
  return letters.length >= minChars;
}

async function readPageTextLayer(
  page: PDFPageProxy,
  minChars: number
): Promise<PdfPageReadResult> {
  const content: TextContent = await page.getTextContent();
  const text = normalizeText(textItemsToText(content));
  const textItems = (content.items as unknown as TextItem[]).map((it) => ({
    str: typeof it.str === "string" ? it.str : "",
    dir: it.dir,
    width: it.width,
    height: it.height,
    transform: it.transform,
  }));
  const meaningful = isPageMeaningful(text, minChars);
  return {
    pageIndex: -1, // nadpisywane przez wywołującego
    text,
    source: meaningful ? "text-layer" : "ocr",
    textItems,
    hasMeaningfulText: meaningful,
  };
}

async function loadPdfDocument(file: File): Promise<PDFDocumentProxy> {
  const arrayBuffer = await file.arrayBuffer();
  try {
    return await getDocument({ data: arrayBuffer }).promise;
  } catch (err: any) {
    const msg = (err?.message || String(err || "")).toLowerCase();
    if (msg.includes("password") || msg.includes("hasło") || msg.includes("encrypted")) {
      throw new Error("PDF jest zabezpieczony hasłem. Proszę usunąć zabezpieczenie i wybrać plik ponownie.");
    }
    if (msg.includes("invalid") || msg.includes("corrupt") || msg.includes("uszkod")) {
      throw new Error("Plik PDF jest uszkodzony lub nieobsługiwany. Proszę wybrać inny plik.");
    }
    throw new Error("Nie można otworzyć pliku PDF: " + (err?.message || "nieznany błąd"));
  }
}

export async function readPdfDocument(
  file: File,
  options: PdfReadOptions = {}
): Promise<PdfReadResult> {
  const {
    lang = POLISH_ENG,
    onProgress,
    minTextCharsPerPage = DEFAULT_MIN_TEXT_CHARS,
  } = options;

  const doc: PDFDocumentProxy = await loadPdfDocument(file);
  const total = doc.numPages;
  const pageResults: PdfPageReadResult[] = [];
  const ocrPages: number[] = [];
  let hasAnyTextLayer = false;

  // --- Krok 1: odczytaj warstwę tekstową każdej strony (jeśli istnieje) ---
  for (let i = 1; i <= total; i++) {
    const page = await doc.getPage(i);
    const pr = await readPageTextLayer(page, minTextCharsPerPage);
    pr.pageIndex = i - 1;
    if (pr.source === "text-layer") hasAnyTextLayer = true;
    else ocrPages.push(i - 1);
    pageResults.push(pr);
    onProgress?.({
      status: "recognizing text",
      progress: Math.round((i / total) * 50),
    });
    await new Promise((r) => setTimeout(r, 0));
  }

  // --- Krok 2: strony bez znaczącej teksty -> renderuj do canvas i OCR ---
  if (ocrPages.length > 0) {
    const arrayBuffer = await file.arrayBuffer();
    const doc2: PDFDocumentProxy = await getDocument({ data: arrayBuffer }).promise;

    for (const pageIndex of ocrPages) {
      const page = await doc2.getPage(pageIndex + 1);
      const viewport = page.getViewport({ scale: 2.0 });
      const canvas = document.createElement("canvas");
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        throw new Error(`Nie można renderować strony ${pageIndex + 1} PDF.`);
      }
      await page.render({ canvasContext: ctx, viewport }).promise;

      const processed = await prepareOcrCanvas(canvas as unknown as HTMLCanvasElement, {
        maxWidth: 1800,
        minWidth: 1000,
        contrast: 1.3,
      });

      onProgress?.({
        status: "recognizing text",
        progress: Math.round(50 + ((ocrPages.indexOf(pageIndex) + 1) / ocrPages.length) * 50),
      });

      const result = await recognizeImage(processed, { lang, onProgress });
      const text = normalizeText(result.text || "");
      pageResults[pageIndex] = {
        ...pageResults[pageIndex],
        text,
        source: "ocr",
        hasMeaningfulText: isPageMeaningful(text, minTextCharsPerPage),
      };
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  const combinedText = pageResults
    .map((pr) => `--- Strona ${pr.pageIndex + 1} ---\n${pr.text}`)
    .join("\n\n");

  return {
    file,
    pages: total,
    pageResults,
    combinedText,
    hasAnyTextLayer,
    ocrPages,
  };
}

export async function readPdfTextOnly(file: File, options: PdfReadOptions = {}): Promise<{
  text: string;
  pages: number;
  hasTextLayer: boolean;
}> {
  const res = await readPdfDocument(file, options);
  return { text: res.combinedText, pages: res.pages, hasTextLayer: res.hasAnyTextLayer };
}
