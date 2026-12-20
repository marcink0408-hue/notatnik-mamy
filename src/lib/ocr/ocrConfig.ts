// Notatnik Mamy – konfiguracja klucza API OCR.space.
// Klucz jest czytelny wyłącznie ze zmiennej środowiskowej VITE_OCR_SPACE_API_KEY.
// Nie wpisuj klucza na stałe w tym pliku ani w żadnym innym pliku źródłowym.

export function getOcrSpaceApiKey(): string | undefined {
  return import.meta.env.VITE_OCR_SPACE_API_KEY;
}

export function isOcrConfigured(): boolean {
  const key = getOcrSpaceApiKey();
  return Boolean(key && key.trim().length > 0);
}

export const OCR_SPACE_ENDPOINT = "https://api.ocr.space/parse/image";
export const OCR_LANGUAGE = "pol";
export const OCR_ENGINE = "2";