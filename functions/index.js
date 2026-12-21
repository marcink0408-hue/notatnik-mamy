const { onRequest } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");
const logger = require("firebase-functions/logger");

const OCR_SPACE_API_KEY = defineSecret("OCR_SPACE_API_KEY");
const MAX_FILE_BYTES = 1024 * 1024;
const ALLOWED_ORIGINS = new Set([
  "https://marcink0408-hue.github.io",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
]);
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);
const requestCounts = new Map();

function setCors(req, res) {
  const origin = req.get("origin");
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    res.set("Access-Control-Allow-Origin", origin);
    res.set("Vary", "Origin");
    res.set("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.set("Access-Control-Allow-Headers", "Content-Type");
  }
  return !origin || ALLOWED_ORIGINS.has(origin);
}

function rateLimited(req) {
  const ip = String(req.headers["x-forwarded-for"] || req.ip || "unknown").split(",")[0].trim();
  const now = Date.now();
  const previous = requestCounts.get(ip) || [];
  const recent = previous.filter((timestamp) => now - timestamp < 60_000);
  if (recent.length >= 12) {
    requestCounts.set(ip, recent);
    return true;
  }
  recent.push(now);
  requestCounts.set(ip, recent);
  return false;
}

function sendError(res, status, code, error) {
  res.status(status).json({ code, error });
}

exports.ocrSpace = onRequest(
  {
    region: "europe-west1",
    timeoutSeconds: 120,
    memory: "512MiB",
    maxInstances: 5,
    secrets: [OCR_SPACE_API_KEY],
    invoker: "public",
  },
  async (req, res) => {
    if (!setCors(req, res)) {
      sendError(res, 403, "ORIGIN_NOT_ALLOWED", "To źródło nie ma dostępu do usługi OCR.");
      return;
    }
    if (req.method === "OPTIONS") {
      res.status(204).send("");
      return;
    }
    if (req.method !== "POST") {
      sendError(res, 405, "METHOD_NOT_ALLOWED", "Dozwolona jest wyłącznie metoda POST.");
      return;
    }
    if (rateLimited(req)) {
      sendError(res, 429, "RATE_LIMIT", "Przekroczono limit zapytań. Spróbuj ponownie za minutę.");
      return;
    }

    try {
      const body = req.body || {};
      const { fileName, mimeType, fileBase64 } = body;
      if (typeof fileBase64 !== "string" || !fileBase64.length) {
        sendError(res, 400, "EMPTY_FILE", "Nie otrzymano pliku do rozpoznania.");
        return;
      }
      if (!ALLOWED_MIME_TYPES.has(String(mimeType || "").toLowerCase())) {
        sendError(res, 415, "UNSUPPORTED_FILE", "Dozwolone formaty: JPG, JPEG, PNG, WEBP i PDF.");
        return;
      }
      const estimatedBytes = Math.floor(fileBase64.length * 3 / 4);
      if (estimatedBytes > MAX_FILE_BYTES) {
        sendError(res, 413, "FILE_TOO_LARGE", "Plik przekracza limit 1 MB aktualnego planu OCR.space.");
        return;
      }
      if (!/^[A-Za-z0-9+/]*={0,2}$/.test(fileBase64)) {
        sendError(res, 400, "INVALID_FILE", "Nieprawidłowe kodowanie przesłanego pliku.");
        return;
      }
      const apiKey = OCR_SPACE_API_KEY.value();
      if (!apiKey) {
        sendError(res, 503, "MISSING_API_KEY", "Brak sekretu OCR_SPACE_API_KEY w Firebase Secret Manager.");
        return;
      }

      const bytes = Buffer.from(fileBase64, "base64");
      if (!bytes.length || bytes.length > MAX_FILE_BYTES) {
        sendError(res, 413, "FILE_TOO_LARGE", "Plik jest pusty lub przekracza limit 1 MB.");
        return;
      }

      const form = new FormData();
      form.append("language", "pol");
      form.append("OCREngine", "2");
      form.append("detectOrientation", "true");
      form.append("isOverlayRequired", String(body.isOverlayRequired !== false));
      form.append("isTable", String(body.isTable !== false));
      form.append("scale", String(body.scale !== false));
      form.append(
        "file",
        new Blob([bytes], { type: mimeType }),
        String(fileName || (mimeType === "application/pdf" ? "document.pdf" : "document.jpg")).replace(/[\\/]/g, "_")
      );

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 105_000);
      let upstream;
      try {
        upstream = await fetch("https://api.ocr.space/parse/image", {
          method: "POST",
          headers: { apikey: apiKey },
          body: form,
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timeout);
      }

      const data = await upstream.json().catch(() => null);
      if (!upstream.ok) {
        const status = upstream.status;
        const code = status === 429 ? "RATE_LIMIT" :
          status === 403 ? "INVALID_API_KEY" :
          status === 413 ? "FILE_TOO_LARGE" :
          status >= 500 ? "OCR_UNAVAILABLE" : "OCR_FAILED";
        const message = data?.ErrorMessage || data?.ErrorDetails || `OCR.space zwrócił HTTP ${status}.`;
        logger.warn("OCR.space upstream rejected request", { status, code });
        sendError(res, status === 429 ? 429 : status === 413 ? 413 : status === 403 ? 502 : 502, code, Array.isArray(message) ? message.join("; ") : String(message));
        return;
      }
      if (!data || !Array.isArray(data.ParsedResults)) {
        sendError(res, 502, "OCR_FAILED", "OCR.space zwrócił nieprawidłową odpowiedź.");
        return;
      }
      if (data.IsErroredOnProcessing) {
        const rawMessage = data.ErrorMessage || data.ErrorDetails || "Nie udało się rozpoznać dokumentu.";
        const message = Array.isArray(rawMessage) ? rawMessage.join("; ") : String(rawMessage);
        const lower = message.toLowerCase();
        const code = /limit|maximum|size|large/.test(lower) ? "FILE_TOO_LARGE" :
          /page|pdf/.test(lower) ? "OCR_FAILED" : "OCR_FAILED";
        sendError(res, 422, code, message);
        return;
      }
      if (!data.ParsedResults.some((page) => String(page.ParsedText || "").trim())) {
        sendError(res, 422, "NO_TEXT", "Nie rozpoznano tekstu na żadnej stronie dokumentu.");
        return;
      }
      res.status(200).json(data);
    } catch (error) {
      logger.error("OCR proxy request failed", error);
      if (error && error.name === "AbortError") {
        sendError(res, 504, "TIMEOUT", "OCR.space nie odpowiedział w wyznaczonym czasie.");
      } else {
        sendError(res, 503, "OCR_UNAVAILABLE", "Usługa OCR jest chwilowo niedostępna.");
      }
    }
  }
);
