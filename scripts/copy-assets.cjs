const fs = require("fs");
const path = require("path");

const ROOT = process.cwd();

function copyFile(src, dst) {
  const dstDir = path.dirname(dst);
  if (!fs.existsSync(dstDir)) {
    fs.mkdirSync(dstDir, { recursive: true });
  }
  if (fs.existsSync(src)) {
    fs.copyFileSync(src, dst);
    console.log("Copied", path.relative(ROOT, src), "→", path.relative(ROOT, dst));
  } else {
    console.warn("Pominięto (brak pliku źródłowego):", path.relative(ROOT, src));
  }
}

// Tesseract.js – pracownik OCR (używany lokalnie zamiast pobierania z CDN).
copyFile(
  path.join("node_modules", "tesseract.js", "dist", "worker.min.js"),
  path.join("public", "tesseract", "worker.min.js")
);

// pdf.js v6 – pracownik przetwarzania PDF w przeglądarce (warstwa tekstowa i renderowanie stron).
copyFile(
  path.join("node_modules", "pdfjs-dist", "build", "pdf.worker.min.mjs"),
  path.join("public", "pdf.worker.min.mjs")
);
