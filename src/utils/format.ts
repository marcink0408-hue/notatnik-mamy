export function formatPLN(value: number): string {
  return new Intl.NumberFormat("pl-PL", {
    style: "currency",
    currency: "PLN",
  }).format(value || 0);
}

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

/** Parsuje kwotę w formacie polskim ("109,38", "1 099,38 zł", "1099.38") na liczbę. */
export function parseAmountPL(text: string | null | undefined): number | null {
  if (text == null) return null;
  const s = String(text).replace(/\s/g, "");
  if (!s) return null;
  const cleaned = s.replace(/[^\d.,-]/g, "");
  if (!cleaned || cleaned === "-" || cleaned === "," || cleaned === ".") return null;

  const lastDot = cleaned.lastIndexOf(".");
  const lastComma = cleaned.lastIndexOf(",");

  let num: number;
  if (lastComma > lastDot) {
    const intPart = cleaned.slice(0, lastComma).replace(/\./g, "");
    const decPart = cleaned.slice(lastComma + 1).replace(/[^0-9]/g, "");
    num = Number(intPart + "." + decPart);
  } else if (lastDot > lastComma) {
    const intPart = cleaned.slice(0, lastDot).replace(/,/g, "");
    num = Number(intPart + cleaned.slice(lastDot).replace(/[^0-9]/g, ""));
  } else {
    num = Number(cleaned.replace(/,/g, ""));
  }
  return isFinite(num) ? num : null;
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

