export function formatDatePL(isoString: string): string {
  if (!isoString) return "";
  const d = new Date(isoString);
  return d.toLocaleDateString("pl-PL", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export function formatDateTimePL(isoString: string): string {
  if (!isoString) return "";
  const d = new Date(isoString);
  return d.toLocaleString("pl-PL", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function isToday(isoString: string): boolean {
  if (!isoString) return false;
  const d = new Date(isoString);
  const today = new Date();
  return (
    d.getDate() === today.getDate() &&
    d.getMonth() === today.getMonth() &&
    d.getFullYear() === today.getFullYear()
  );
}

export function sumBy<T>(items: T[], key: keyof T): number {
  return items.reduce((acc, item) => acc + (Number(item[key]) || 0), 0);
}

export function groupByMonth<T>(items: T[], dateKey: keyof T): Record<string, T[]> {
  const result: Record<string, T[]> = {};
  items.forEach((item) => {
    const d = new Date(String(item[dateKey]));
    const key = d.toISOString().slice(0, 7); // YYYY-MM
    if (!result[key]) result[key] = [];
    result[key].push(item);
  });
  return result;
}

export function esc(text: string): string {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Parsuje kwotę w formacie polskim na liczbę.
 * Obsługuje:
 *   "109,38"      → 109.38   (przecinek = separator dziesiętny)
 *   "109.38"      → 109.38   (kropka = separator dziesiętny, gdy nie ma tysięcy)
 *   "1 234,56"    → 1234.56  (spacja jako tysiąc, przecinek dziesiętny)
 *   "1.234,56"    → 1234.56  (kropka tysiąc, przecinek dziesiętny)
 *   "1.234"       → 1234     (kropka tysiąc, gdy nie ma części dziesiętnej)
 *   "10938"       → 10938    (liczba całkowita)
 * Nie mnoży kwot przez 100 ani 1000. Zwraca null gdy nie da się sparsować.
 */
export function parseAmountPL(text: string | null | undefined): number | null {
  if (text == null) return null;
  const s = String(text).trim();
  if (!s) return null;

  // Usuń walutę i inne niepotrzebne znaki, zachowaj cyfry, spacje, kropki, przecinki, minus
  let cleaned = s.replace(/[^\d\s.,-]/g, "").replace(/\s+/g, " ").trim();
  if (!cleaned || cleaned === "-" || cleaned === "," || cleaned === ".") return null;

  const lastDot = cleaned.lastIndexOf(".");
  const lastComma = cleaned.lastIndexOf(",");

  let num: number;

  if (lastComma > lastDot) {
    // Polski format: przecinek jest separatorem dziesiętnym.
    // Kropki przed przecinkiem to separatory tysięcy – usuń je.
    const intPart = cleaned.slice(0, lastComma).replace(/\./g, "").replace(/\s/g, "");
    const decPart = cleaned.slice(lastComma + 1).replace(/[^0-9]/g, "");
    if (!intPart && !decPart) return null;
    num = Number((intPart || "0") + "." + (decPart || "0"));
  } else if (lastDot > lastComma) {
    // Kropka jest ostatnim separatorem.
    // Jeśli po kropce są 3 cyfry → kropka to separator tysięcy (np. "1.234").
    // Jeśli po kropce są 1-2 cyfry → kropka to separator dziesiętny (np. "109.38").
    const afterDot = cleaned.slice(lastDot + 1).replace(/[^0-9]/g, "");
    if (afterDot.length === 3 && lastComma === -1) {
      // Prawdopodobnie separator tysięcy: "1.234"
      const intPart = cleaned.slice(0, lastDot).replace(/[^0-9]/g, "");
      num = Number(intPart || "0");
    } else {
      // Separator dziesiętny: usuń wszystkie inne kropki (tysiące) i spacje.
      const intPart = cleaned.slice(0, lastDot).replace(/\./g, "").replace(/\s/g, "");
      num = Number((intPart || "0") + "." + afterDot);
    }
  } else {
    // Brak kropki ani przecinka – liczba całkowita, ewentualnie ze spacjami tysiąca.
    const intPart = cleaned.replace(/\./g, "").replace(/\s/g, "");
    if (!intPart) return null;
    num = Number(intPart);
  }

  return isFinite(num) ? num : null;
}

/** Formatuje liczbę jako kwotę w PLN w formacie polskim: "109,38 zł". */
export function formatPLN(value: number): string {
  return new Intl.NumberFormat("pl-PL", {
    style: "currency",
    currency: "PLN",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value || 0);
}

/** Parsuje datę w formacie polskim (DD.MM.RRRR lub RRRR-MM-DD) na ISO YYYY-MM-DD. */
export function parseDateToISO(text: string | null | undefined): string | null {
  if (!text) return null;
  const m = String(text).match(/(\d{1,2})[.\/-](\d{1,2})[.\/-](\d{2,4})/);
  if (!m) return null;
  let d = parseInt(m[1], 10);
  let mo = parseInt(m[2], 10);
  let y = parseInt(m[3], 10);
  if (y < 100) y += 2000;
  if (y < 1900 || y > 2100 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return `${String(y).padStart(4, "0")}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** Parsuje czas HH:MM lub HH:MM:SS. */
export function parseTime(text: string | null | undefined): string | null {
  if (!text) return null;
  const m = String(text).match(/(\d{1,2}):(\d{2})/);
  if (!m) return null;
  return `${String(parseInt(m[1], 10)).padStart(2, "0")}:${m[2]}`;
}

/** Wszystkie daty ISO znalezione w tekście, w kolejności wystąpienia. */
export function findDatesISO(text: string): string[] {
  const out: string[] = [];
  const re = /(\d{1,2})[.\/-](\d{1,2})[.\/-](\d{2,4})/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text))) {
    const iso = parseDateToISO(match[0]);
    if (iso && !out.includes(iso)) out.push(iso);
  }
  return out;
}

/** Wszystkie kwoty znalezione w tekście, w kolejności wystąpienia. */
export function findAmountsPL(text: string): number[] {
  const out: number[] = [];
  const re = /(\d{1,3}(?:[\s.,]\d{3})*(?:[.,]\d{1,4})?|\d+[.,]\d{1,4})/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text))) {
    const v = parseAmountPL(match[0]);
    if (v !== null && v > 0 && v < 10_000_000 && !out.includes(v)) out.push(v);
  }
  return out;
}

