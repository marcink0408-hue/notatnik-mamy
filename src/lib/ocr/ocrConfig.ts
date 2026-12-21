// OCR.space is called only by the Firebase Cloud Function.
// The API key is stored in Firebase Secret Manager and is never shipped to the browser.
export function getOcrSpaceApiKey(): undefined {
  return undefined;
}

export function isOcrConfigured(): boolean {
  return Boolean(OCR_PROXY_ENDPOINT);
}

export const OCR_PROXY_ENDPOINT =
  import.meta.env.VITE_OCR_PROXY_URL ||
  "https://europe-west1-notatnik-mamy.cloudfunctions.net/ocrSpace";
export const OCR_SPACE_ENDPOINT = OCR_PROXY_ENDPOINT;
export const OCR_LANGUAGE = "pol";
export const OCR_ENGINE = "2";
