// Uniwersalny parser tekstu OCR – reguły ogólne, bez kodu pod konkretnego sprzedawcę.
const AMOUNT = /-?\d{1,3}(?:[ .]\d{3})*[,.]\d{2}(?!\d)|-?\d+[,.]\d{2}(?!\d)/g;
const DATE = /\b(\d{4})[-./](\d{2})[-./](\d{2})\b|\b(\d{1,2})[-./](\d{1,2})[-./](\d{4})\b/g;

export const toNumber = (s: string) => Number(s.replace(/[ .](?=\d{3})/g, "").replace(",", "."));
export const amountsIn = (s: string) => (s.replace(DATE, " ").match(AMOUNT) || []).map(toNumber);
export const datesIn = (s: string) => [...s.matchAll(DATE)].map((m) =>
  m[1] ? `${m[1]}-${m[2]}-${m[3]}` : `${m[6]}-${m[5].padStart(2, "0")}-${m[4].padStart(2, "0")}`);
export const linesOf = (t: string) => t.split(/\r?\n/).map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean);

export function validNip(n: string) {
  if (!/^\d{10}$/.test(n)) return false;
  const sum = [6, 5, 7, 2, 3, 4, 5, 6, 7].reduce((a, w, i) => a + w * Number(n[i]), 0);
  return sum % 11 === Number(n[9]);
}
export function findNip(text: string): string | null {
  const all = [...text.matchAll(/(?<!\d)\d{3}[- ]?\d{2,3}[- ]?\d{2}[- ]?\d{2,3}(?!\d)/g)]
    .map((m) => ({ nip: m[0].replace(/\D/g, ""), at: m.index! })).filter((c) => validNip(c.nip));
  const seller = text.search(/sprzedawca|wystawca/i);
  return (all.find((c) => seller >= 0 && c.at > seller) || all[0])?.nip ?? null;
}

function labelled(lines: string[], labels: RegExp[], read: (s: string) => any[]) {
  for (const re of labels) {
    for (let i = lines.length - 1; i >= 0; i--) {
      const m = lines[i].match(re);
      if (!m) continue;
      const found = read(lines[i].slice(m.index!));
      const value = found.length ? found : read(lines[i + 1] || "");
      if (value.length) return value[value.length - 1];
    }
  }
  return null;
}

export function findItems(lines: string[]) {
  const skip = /suma|razem|ogółem|do zapłaty|podatek|ptu|sprzeda[żz]|nip|reszta|gotówka|karta|płatn|rachunek|netto|brutto|rabat|saldo/i;
  const items: any[] = [];
  let previous = "";
  for (const line of lines) {
    const amounts = amountsIn(line);
    if (skip.test(line) || !amounts.length || datesIn(line).length) { previous = skip.test(line) ? "" : line; continue; }
    const q = line.match(/(\d+(?:[,.]\d{1,3})?)\s*(szt|kg|l|op|kpl|mc|kwh|m3)?\.?\s*[x×*]\s*(\d+[,.]\d{2,6})/i)
      || line.match(/(\d+(?:[,.]\d{1,3})?)\s*(szt|kg|op|kpl|mc|kwh|m3)\b/i);
    let name = line.slice(0, q ? q.index : line.search(/-?\d+[,.]\d{2}/)).replace(/^\d+[.)]?\s+/, "").trim();
    if (!/\p{L}{2}/u.test(name)) name = previous;
    previous = "";
    if (!/\p{L}{2}/u.test(name)) continue;
    const value = amounts[amounts.length - 1];
    const qty = q ? Number(q[1].replace(",", ".")) || 1 : 1;
    items.push({ nazwa: name, ilość: qty, jednostka: q?.[2] || null, cena: Math.round((value / qty) * 100) / 100, wartość: value, kategoria: "Inne", pewność: "średnia", surowyWiersz: line });
  }
  return items;
}

export function enhance(type: string, text: string, base: any) {
  const lines = linesOf(text);
  const money = (l: RegExp[]) => labelled(lines, l, amountsIn);
  const date = (l: RegExp[]) => labelled(lines, l, datesIn);
  const total = money([/do zapłaty/i, /suma\s*(pln|:|\d)/i, /razem brutto|wartość brutto|kwota brutto/i, /razem|ogółem/i, /kwota/i]);
  const issued = date([/data wystawienia/i, /data sprzedaży/i, /z dnia/i]) ?? datesIn(text)[0] ?? null;
  const sellerLabel = lines.findIndex((l) => /\\bsprzedawca\\b/i.test(l));
  const companyPattern = /([\\p{L}][\\p{L}\\p{N} .,&-]{2,100}?(?:sp\\.\\s*z\\s*o\\.?\\s*o\\.?|S\\.\\s*A\\.|sp\\.\\s*j\\.))/iu;
  const sellerCandidates = sellerLabel >= 0 ? lines.slice(sellerLabel, sellerLabel + 5) : [];
  const seller = sellerCandidates.map((l) => l.replace(/^.*?\\bsprzedawca\\b\\s*/i, "").trim()).map((l) => l.match(companyPattern)?.[1]?.trim() || "").find(Boolean)
    ?? lines.find((l, i) => i < 12 && companyPattern.test(l))?.match(companyPattern)?.[1]?.trim()
    ?? lines.find((l, i) => i < 8 && /\\b(?:sklep|market|firma)\\b/i.test(l)) ?? null;
  const number = text.match(/(?:numer\\s+faktury|faktura\\s*(?:vat)?\\s*(?:nr|numer)|rachunek\\s*(?:nr|numer)|umowa\\s*(?:nr|numer)|zamówienie\\s*(?:nr|numer))\\s*[:#]?\\s*([A-Z0-9][A-Z0-9/_-]{5,})/i)?.[1] ?? null;
  const due = date([/termin płatności/i, /płatne do/i, /zapłaty do/i]);
  const pola: any = { ...base.pola };
  const fill = (key: string, value: any, force = false) => {
    const old = pola[key]?.value;
    if (value != null && value !== "" && (force || old == null || old === "")) pola[key] = { value, pewność: "średnia" };
    else if (old != null && datesIn(String(old)).length) pola[key] = { ...pola[key], value: datesIn(String(old))[0] };
  };
  fill("nip", findNip(text), true);
  if (type === "Paragon sklepowy") { fill("sklep", seller); fill("data", issued, true); fill("suma", total, true); }
  if (type === "Faktura/rachunek") {
    fill("sprzedawca", seller); fill("numerFaktury", number); fill("dataWystawienia", issued, true);
    fill("brutto", total, true); fill("terminPłatności", due, true);
  }
  if (type === "Pasek wypłaty") { fill("pracodawca", seller); fill("dataWypłaty", date([/data wypłaty/i]) ?? issued); fill("kwotaWypłacona", money([/do wypłaty/i, /netto/i])); }
  if (type === "Umowa") { fill("dataRozpoczęcia", date([/od dnia|zawarta|rozpoczę/i]) ?? issued); fill("dataZakończenia", date([/do dnia|zakończ|obowiązuje do/i])); fill("kwotaZobowiązania", total); }
  if (type === "Kredyt/harmonogram rat") { fill("nazwa", seller); fill("kwotaRaty", money([/kwota raty|wysokość raty|rata/i])); }
  if (type === "Gwarancja/dowód zakupu") { fill("sklep", seller); fill("dataZakupu", issued); fill("cenaZakupu", total); }
  if (type === "Zakup internetowy") { fill("sklep", seller); fill("data", issued); fill("kwota", total); fill("numerZamówienia", number); }
  // A zero-value utility invoice must not inherit false line items from informational pages.
  const items = type === "Faktura/rachunek" && total === 0 ? [] : findItems(lines);
  const old = pola.items?.value || [];
  const gap = (list: any[]) => list.length ? Math.abs(list.reduce((a, i) => a + Number(i.wartość || 0), 0) - (total || 0)) : Infinity;
  if (type === "Faktura/rachunek" && total === 0) pola.items = { value: [], pewność: "wysoka" };
  else if (gap(items) < gap(old) || (!old.length && items.length)) pola.items = { value: items, pewność: "średnia" };
  return { ...base, pola };
}
