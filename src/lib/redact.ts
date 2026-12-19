// Notatnik Mamy – redakcja danych osobowych (redact.ts).
// Zachowuje NIP sprzedawcy i numery dokumentów.
// Maskuje/usuwa: PESEL, numery rachunków/IBAN, e-maile, telefony, imię, nazwisko i adres nabywcy.

const REGEXES: Array<{ name: string; re: RegExp; mask: string }> = [
  { name: "PESEL", re: /\b\d{11}\b/g, mask: "[PESEL]" },
  { name: "IBAN", re: /\b[A-Z]{2}\d{2}[A-Z0-9]{10,30}\b/g, mask: "[IBAN]" },
  { name: "Numer rachunku", re: /\b\d{26}\b/g, mask: "[NR Rachunku]" },
  { name: "E-mail", re: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, mask: "[E-mail]" },
  { name: "Telefon", re: /\b(\+?\d{1,3}[\s-])?\d{3}[\s-]?\d{3}[\s-]?\d{3}\b/g, mask: "[Telefon]" },
];

export function redactText(text: string): string {
  if (!text) return "";
  let result = text;
  for (const { re, mask } of REGEXES) {
    result = result.replace(re, mask);
  }
  return result;
}

export function redactRecord<T extends Record<string, any>>(record: T): T {
  const out: Record<string, any> = { ...record };
  // Nie redactujemy: nip, numerDokumentu, documentId, nr dokumentu paragonu (zachowujemy)
  const polyaDoRedakcji = [
    "adres", "adresNabywcy", "imie", "nazwisko", "imię", "nazwisko",
    "email", "e-mail", "telefon", "telefonKontaktowy", "pesel", "IBAN", "numerRachunku",
  ];
  for (const key of Object.keys(out)) {
    const kl = key.toLowerCase();
    if (polyaDoRedakcji.some(p => kl.includes(p.toLowerCase()))) {
      if (typeof out[key] === "string") out[key] = redactText(out[key]);
      else out[key] = "[redagowane]";
    }
    // Redakcja wartości tekstowych pól które mogą zawierać dane osobowe (oprócz NIP i numerów dokumentów)
    if (typeof out[key] === "string" && key !== "nip" && key !== "documentNumber" && key !== "numerDokumentu") {
      out[key] = redactText(out[key]);
    }
  }
  return out as T;
}

// Czy zachować pole (nie redagować) – NIP i numery dokumentów są bezpieczne do zachowania
export function shouldKeepField(field: string): boolean {
  const keep = ["nip", "documentNumber", "numerDokumentu", "documentId", "transactionId", "templateId", "obligationId"];
  return keep.includes(field);
}