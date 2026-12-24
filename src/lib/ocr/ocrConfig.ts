// OCR.space is called directly from the browser.
// IMPORTANT: VITE_OCR_SPACE_API_KEY is embedded in the public JavaScript bundle.
// This is intentional for the user's free GitHub Pages setup; the key is public.
export function getOcrSpaceApiKey(): string {
  return String(import.meta.env.VITE_OCR_SPACE_API_KEY || "").trim();
}

export function isOcrConfigured(): boolean {
  return Boolean(getOcrSpaceApiKey());
}

export const OCR_SPACE_ENDPOINT = "https://api.ocr.space/parse/image";
export const OCR_LANGUAGE = "pol";
export const OCR_ENGINE = "2";
