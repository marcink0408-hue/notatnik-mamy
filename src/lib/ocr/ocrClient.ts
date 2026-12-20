// Notatnik Mamy – klient OCR.space (bezpośrednie wywołanie API z frontendu).
// Endpoint: https://api.ocr.space/parse/image
// Nie wysyła plików większych niż 1 MB. Wymaga klucza VITE_OCR_SPACE_API_KEY.

import { getOcrSpaceApiKey, isOcrConfigured, OCR_SPACE_ENDPOINT, OCR_LANGUAGE, OCR_ENGINE } from "./ocrConfig";
import type { OcrSpaceResponse, OcrParsedResult } from "./receiptTypes";

export class OcrSpaceError extends Error {
  constructor(message: string, public readonly code?: string | number) {
    super(message);
    this.name = "OcrSpaceError";
  }
}

export interface OcrSpaceOptions {
  language?: string;
  engine?: string;
  isOverlayRequired?: boolean;
  isTable?: boolean;
  scale?: boolean;
  onProgress?: (stage: string, percent: number) => void;
}

export async function sendToOcrSpace(
  imageBlob: Blob,
  options: OcrSpaceOptions = {}
): Promise<OcrSpaceResponse> {
  if (!isOcrConfigured()) {
    throw new OcrSpaceError(
      "Brak klucza API OCR.space. Skonfiguruj zmienną VITE_OCR_SPACE_API_KEY w środowisku (GitHub Secrets lub .env.local).",
      "MISSING_API_KEY"
    );
  }

  const apiKey = getOcrSpaceApiKey()!;
  const {
    language = OCR_LANGUAGE,
    engine = OCR_ENGINE,
    isOverlayRequired = true,
    isTable = true,
    scale = true,
    onProgress,
  } = options;

  if (imageBlob.size > 1024 * 1024) {
    throw new OcrSpaceError(
      `Obraz przekracza limit 1 MB (${Math.round(imageBlob.size / 1024)} KB). Optymalizuj obraz przed wysłaniem.`,
      "IMAGE_TOO_LARGE"
    );
  }

  onProgress?.("wysyłanie", 30);

  const formData = new FormData();
  formData.append("apikey", apiKey);
  formData.append("language", language);
  formData.append("OCREngine", engine);
  formData.append("isOverlayRequired", String(isOverlayRequired));
  formData.append("isTable", String(isTable));
  formData.append("scale", String(scale));
  formData.append("file", imageBlob, "receipt.jpg");

  onProgress?.("wysyłanie", 60);

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 60000);

  try {
    const response = await fetch(OCR_SPACE_ENDPOINT, {
      method: "POST",
      body: formData,
      signal: controller.signal,
    });

    clearTimeout(timeoutId);
    onProgress?.("analiza", 80);

    if (!response.ok) {
      let detail = "";
      try {
        const errBody = await response.text();
        detail = ` (${errBody.slice(0, 200)})`;
      } catch {}
      throw new OcrSpaceError(
        `Błąd serwera OCR.space: ${response.status}${detail}`,
        response.status
      );
    }

    const data: OcrSpaceResponse = await response.json();

    if (data.IsErroredOnProcessing && data.ErrorMessage) {
      const msg = Array.isArray(data.ErrorMessage) ? data.ErrorMessage.join("; ") : data.ErrorMessage;
      throw new OcrSpaceError(`Błąd OCR.space: ${msg}`, data.OCRExitCode);
    }

    if (!data.ParsedResults || data.ParsedResults.length === 0) {
      throw new OcrSpaceError("OCR.space nie zwróci żadnych wyników parsowania.", "NO_RESULTS");
    }

    onProgress?.("analiza", 100);
    return data;
  } catch (err) {
    clearTimeout(timeoutId);
    if (err instanceof OcrSpaceError) throw err;
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new OcrSpaceError("Przekroczono czas oczekiwania na odpowiedź z OCR.space.", "TIMEOUT");
    }
    if (err instanceof TypeError && err.message.includes("Failed to fetch")) {
      throw new OcrSpaceError("Brak połączenia z internetem. Sprawdź sieć i spróbuj ponownie.", "NETWORK");
    }
    throw new OcrSpaceError(`Nieznany błąd OCR.space: ${err instanceof Error ? err.message : String(err)}`, "UNKNOWN");
  }
}

/**
 * Ekstrahuje pierwszy ParsedResults z odpowiedzi OCR.space.
 * Jeśli brak Overlay, ale jest ParsedText – stosuje tryb awaryjny.
 */
export function extractFirstResult(response: OcrSpaceResponse): OcrParsedResult {
  const result = response.ParsedResults[0];
  if (!result) {
    throw new OcrSpaceError("Brak ParsedResults w odpowiedzi OCR.space.", "NO_PARSED_RESULT");
  }
  return result;
}