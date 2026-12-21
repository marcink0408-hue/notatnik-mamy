// Secure OCR.space client. The browser sends the document to our Firebase Function;
// the OCR.space API key is read only from Firebase Secret Manager on the server.
import { OCR_PROXY_ENDPOINT, OCR_LANGUAGE, OCR_ENGINE } from "./ocrConfig";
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

function toBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      const comma = result.indexOf(",");
      if (comma < 0) {
        reject(new OcrSpaceError("Nie udało się przygotować pliku do wysłania.", "FILE_READ"));
        return;
      }
      resolve(result.slice(comma + 1));
    };
    reader.onerror = () => reject(new OcrSpaceError("Nie udało się odczytać pliku.", "FILE_READ"));
    reader.readAsDataURL(blob);
  });
}

function errorMessage(code: string | number | undefined, fallback: string): string {
  switch (String(code || "")) {
    case "MISSING_API_KEY":
      return "Usługa OCR nie jest skonfigurowana. Administrator musi skonfigurować sekret OCR.space w Firebase.";
    case "FILE_TOO_LARGE":
      return "Plik przekracza limit 1 MB obsługiwany przez aktualny plan OCR.space. Zmniejsz plik lub użyj planu z wyższym limitem.";
    case "UNSUPPORTED_FILE":
      return "Nieobsługiwany format. Wybierz JPG, JPEG, PNG, WEBP lub PDF.";
    case "RATE_LIMIT":
      return "Przekroczono limit zapytań OCR.space. Odczekaj chwilę i spróbuj ponownie.";
    case "INVALID_API_KEY":
      return "OCR.space odrzucił klucz API. Administrator musi sprawdzić konfigurację sekretu.";
    case "OCR_UNAVAILABLE":
      return "OCR.space jest chwilowo niedostępny. Spróbuj ponownie później.";
    case "NO_TEXT":
      return "Nie rozpoznano tekstu w dokumencie. Sprawdź jakość zdjęcia lub PDF.";
    case "TIMEOUT":
      return "Przekroczono czas oczekiwania na OCR.space. Spróbuj ponownie.";
    case "NETWORK":
      return "Nie można połączyć się z usługą OCR. Sprawdź połączenie internetowe.";
    default:
      return fallback;
  }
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

  if (!OCR_PROXY_ENDPOINT) {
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

  onProgress?.("przygotowanie dokumentu", 10);
  const fileBase64 = await toBase64(fileBlob);
  onProgress?.("wysyłanie do bezpiecznego serwera OCR", 30);

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 120000);

  try {
    const response = await fetch(OCR_PROXY_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fileName,
        mimeType: fileBlob.type || "application/octet-stream",
        fileBase64,
        language,
        engine,
        isOverlayRequired,
        isTable,
        scale,
      }),
      signal: controller.signal,
    });

    onProgress?.("rozpoznawanie tekstu przez OCR.space", 70);
    const payload = await response.json().catch(() => null);

    if (!response.ok) {
      const code = payload?.code || response.status;
      const message = errorMessage(code, payload?.error || `Błąd serwera OCR: HTTP ${response.status}.`);
      throw new OcrSpaceError(message, code);
    }

    const data = payload as OcrSpaceResponse | null;
    if (!data || !Array.isArray(data.ParsedResults) || data.ParsedResults.length === 0) {
      throw new OcrSpaceError("OCR.space nie zwrócił wyników rozpoznawania.", "NO_RESULTS");
    }
    if (data.IsErroredOnProcessing) {
      const details = Array.isArray(data.ErrorMessage)
        ? data.ErrorMessage.join("; ")
        : String(data.ErrorMessage || data.ErrorDetails || "Nieznany błąd OCR.space");
      throw new OcrSpaceError(details, data.OCRExitCode || "OCR_FAILED");
    }
    if (!data.ParsedResults.some((page) => (page.ParsedText || "").trim().length > 0)) {
      throw new OcrSpaceError(errorMessage("NO_TEXT", ""), "NO_TEXT");
    }

    onProgress?.("analiza dokumentu zakończona", 100);
    return data;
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
      return text ? `--- Strona ${page.Page || index + 1} ---\\n${text}` : "";
    })
    .filter(Boolean)
    .join("\\n\\n");
}
