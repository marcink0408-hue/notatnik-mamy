// Direct browser client for OCR.space.
// The API key is intentionally public and is embedded in the GitHub Pages build.
import {
  getOcrSpaceApiKey,
  OCR_SPACE_ENDPOINT,
  OCR_LANGUAGE,
  OCR_ENGINE,
} from "./ocrConfig";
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
  fileName?: string;
  onProgress?: (stage: string, percent: number) => void;
}

const MAX_OCR_FILE_BYTES = 1024 * 1024;

function errorMessage(code: string | number | undefined, fallback: string): string {
  switch (String(code || "")) {
    case "MISSING_API_KEY":
      return "Brak klucza OCR.space. Sprawdź sekret VITE_OCR_SPACE_API_KEY w GitHub Actions.";
    case "FILE_TOO_LARGE":
      return "Plik przekracza limit 1 MB aktualnego planu OCR.space. Zmniejsz plik lub użyj planu z wyższym limitem.";
    case "UNSUPPORTED_FILE":
      return "Nieobsługiwany format. Wybierz JPG, JPEG, PNG, WEBP lub PDF.";
    case "RATE_LIMIT":
      return "Przekroczono limit zapytań OCR.space. Odczekaj chwilę i spróbuj ponownie.";
    case "INVALID_API_KEY":
      return "OCR.space odrzucił klucz API. Sprawdź sekret VITE_OCR_SPACE_API_KEY w GitHub.";
    case "OCR_UNAVAILABLE":
      return "OCR.space jest chwilowo niedostępny. Spróbuj ponownie później.";
    case "NO_TEXT":
      return "Nie rozpoznano tekstu w dokumencie. Sprawdź jakość zdjęcia lub PDF.";
    case "TIMEOUT":
      return "Przekroczono czas oczekiwania na OCR.space. Spróbuj ponownie.";
    case "NETWORK":
      return "Nie można połączyć się z OCR.space. Sprawdź połączenie internetowe lub dostępność API.";
    default:
      return fallback;
  }
}

function getApiError(data: any, status: number): { code: string; message: string } {
  const raw = data?.ErrorMessage || data?.ErrorDetails || data?.error || "";
  const message = Array.isArray(raw) ? raw.join("; ") : String(raw);
  const lower = message.toLowerCase();

  if (status === 429 || /rate.?limit|too many requests|quota/.test(lower)) {
    return { code: "RATE_LIMIT", message: errorMessage("RATE_LIMIT", "") };
  }
  if (status === 401 || status === 403 || /invalid.*api.?key|apikey.*invalid|unauthorized/.test(lower)) {
    return { code: "INVALID_API_KEY", message: errorMessage("INVALID_API_KEY", "") };
  }
  if (status === 413 || /file.*(large|size)|maximum.*size|too large/.test(lower)) {
    return { code: "FILE_TOO_LARGE", message: errorMessage("FILE_TOO_LARGE", "") };
  }
  if (status >= 500) {
    return { code: "OCR_UNAVAILABLE", message: errorMessage("OCR_UNAVAILABLE", "") };
  }
  return {
    code: "OCR_FAILED",
    message: message || `OCR.space zwrócił HTTP ${status}.`,
  };
}

export async function sendToOcrSpace(
  fileBlob: Blob,
  options: OcrSpaceOptions = {}
): Promise<OcrSpaceResponse> {
  const {
    language = OCR_LANGUAGE,
    engine = OCR_ENGINE,
    isOverlayRequired = true,
    isTable = true,
    scale = true,
    fileName = fileBlob.type === "application/pdf" ? "document.pdf" : "document.jpg",
    onProgress,
  } = options;

  const apiKey = getOcrSpaceApiKey();
  if (!apiKey) {
    throw new OcrSpaceError(errorMessage("MISSING_API_KEY", ""), "MISSING_API_KEY");
  }
  if (fileBlob.size === 0) {
    throw new OcrSpaceError("Wybrany plik jest pusty.", "EMPTY_FILE");
  }
  if (fileBlob.size > MAX_OCR_FILE_BYTES) {
    throw new OcrSpaceError(errorMessage("FILE_TOO_LARGE", ""), "FILE_TOO_LARGE");
  }

  const allowedTypes = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
  if (fileBlob.type && !allowedTypes.includes(fileBlob.type.toLowerCase())) {
    throw new OcrSpaceError(errorMessage("UNSUPPORTED_FILE", ""), "UNSUPPORTED_FILE");
  }

  onProgress?.("przygotowanie dokumentu", 15);
  const form = new FormData();
  form.append("file", fileBlob, fileName);
  form.append("language", language);
  form.append("OCREngine", engine);
  form.append("detectOrientation", "true");
  form.append("isOverlayRequired", String(isOverlayRequired));
  form.append("isTable", String(isTable));
  form.append("scale", String(scale));

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 120000);

  try {
    onProgress?.("wysyłanie dokumentu bezpośrednio do OCR.space", 35);
    const response = await fetch(OCR_SPACE_ENDPOINT, {
      method: "POST",
      headers: { apikey: apiKey },
      body: form,
      signal: controller.signal,
    });

    onProgress?.("rozpoznawanie tekstu przez OCR.space", 75);
    const data = await response.json().catch(() => null);

    if (!response.ok) {
      const failure = getApiError(data, response.status);
      throw new OcrSpaceError(failure.message, failure.code);
    }
    if (!data || !Array.isArray(data.ParsedResults) || data.ParsedResults.length === 0) {
      const raw = data?.ErrorMessage || data?.ErrorDetails;
      const message = Array.isArray(raw) ? raw.join("; ") : String(raw || "OCR.space nie zwrócił wyników rozpoznawania.");
      throw new OcrSpaceError(message, "NO_RESULTS");
    }
    if (data.IsErroredOnProcessing) {
      const raw = data.ErrorMessage || data.ErrorDetails || "Nie udało się rozpoznać dokumentu.";
      const message = Array.isArray(raw) ? raw.join("; ") : String(raw);
      const failure = getApiError(data, 422);
      throw new OcrSpaceError(failure.code === "OCR_FAILED" ? message : failure.message, failure.code);
    }
    if (!data.ParsedResults.some((page: any) => String(page.ParsedText || "").trim().length > 0)) {
      throw new OcrSpaceError(errorMessage("NO_TEXT", ""), "NO_TEXT");
    }

    onProgress?.("analiza dokumentu zakończona", 100);
    return data as OcrSpaceResponse;
  } catch (err) {
    if (err instanceof OcrSpaceError) throw err;
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new OcrSpaceError(errorMessage("TIMEOUT", ""), "TIMEOUT");
    }
    if (err instanceof TypeError) {
      throw new OcrSpaceError(errorMessage("NETWORK", ""), "NETWORK");
    }
    throw new OcrSpaceError(
      err instanceof Error ? err.message : "Nieznany błąd komunikacji z OCR.space.",
      "UNKNOWN"
    );
  } finally {
    clearTimeout(timeoutId);
  }
}

export function extractFirstResult(response: OcrSpaceResponse): OcrParsedResult {
  const result = response.ParsedResults[0];
  if (!result) {
    throw new OcrSpaceError("Brak wyników stron w odpowiedzi OCR.space.", "NO_PARSED_RESULT");
  }
  return result;
}

export function extractAllResultsText(response: OcrSpaceResponse): string {
  return response.ParsedResults
    .map((page, index) => {
      const text = (page.ParsedText || "").trim();
      return text ? `--- Strona ${page.Page || index + 1} ---\n${text}` : "";
    })
    .filter(Boolean)
    .join("\n\n");
}
