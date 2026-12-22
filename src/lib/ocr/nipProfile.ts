// Trwałe ustawienia parsera po NIP: /notatnik_mamy/ocrStoreTemplates/{NIP}
import { dbService } from "@/lib/db";
import { amountsIn, datesIn, linesOf, toNumber } from "./universalParser";

type Anchor = { label: string; off: number; last: boolean };
export interface NipProfile {
  nazwa?: string; kategoria?: string; liczba?: number;
  kotwice?: Record<string, Anchor>;
  produkty?: Record<string, { nazwa: string; kategoria: string }>;
  pomijane?: Record<string, boolean>;
}
export const SELLER_KEY: Record<string, string> = {
  "Paragon sklepowy": "store", "Faktura/rachunek": "sprzedawca", "Pasek wypłaty": "pracodawca",
  "Umowa": "nazwa", "Kredyt/harmonogram rat": "nazwa", "Gwarancja/dowód zakupu": "sklep", "Zakup internetowy": "sklep",
};
const LEARN = ["date", "total", "numerDokumentu", "numerFaktury", "dataWystawienia", "dataSprzedazy", "terminPłatności", "netto", "vat", "brutto",
  "dataWypłaty", "wynagrodzenieBrutto", "wynagrodzenieNetto", "kwotaWypłacona", "dataRozpoczęcia", "dataZakończenia", "kwotaZobowiązania",
  "kwotaRaty", "saldo", "dataZakupu", "cenaZakupu", "data", "kwota", "numerZamówienia"];
const isDate = (k: string) => /^(date|data|termin)/.test(k);
const isMoney = (k: string) => /total|netto|vat|brutto|kwota|saldo|cena|wynagrodzenie/i.test(k);
const letters = (s: string) => s.toLowerCase().normalize("NFD").replace(/ł/g, "l").replace(/[^a-z]/g, "");
export const productKey = (s: string) => s.toLowerCase().normalize("NFD").replace(/ł/g, "l").replace(/[^a-z0-9]/g, "").slice(0, 80);
const clean = (nip: string) => String(nip || "").replace(/\D/g, "");

export async function loadProfile(nip: string): Promise<NipProfile | null> {
  return clean(nip).length === 10 ? ((await dbService.getOnce("ocrStoreTemplates", clean(nip))) as any) : null;
}

function position(line: string, key: string, value: string) {
  if (isDate(key)) { const i = datesIn(line).indexOf(value); return i < 0 ? -1 : line.search(/\d{1,4}[-./]\d{1,2}[-./]\d{2,4}/); }
  if (isMoney(key)) {
    const n = toNumber(value);
    const m = [...line.matchAll(/-?\d[\d ]*[,.]\d{2}(?!\d)/g)].find((x) => Math.abs(toNumber(x[0]) - n) < 0.005);
    return m ? m.index! : -1;
  }
  return line.indexOf(value);
}

function anchorFor(lines: string[], key: string, value: string): Anchor | null {
  for (let i = 0; i < lines.length; i++) {
    const at = position(lines[i], key, value);
    if (at < 0) continue;
    const same = letters(lines[i].slice(0, at)).slice(-30);
    const label = same.length >= 3 ? same : letters(lines[i - 1] || "").slice(-30);
    if (label.length < 3) continue;
    const found = isMoney(key) ? amountsIn(lines[i]) : [];
    return { label, off: same.length >= 3 ? 0 : 1, last: found.length > 1 && Math.abs(found[found.length - 1] - toNumber(value)) < 0.005 };
  }
  return null;
}

export function applyProfile(profile: NipProfile, type: string, form: Record<string, any>, items: any[], text: string) {
  const lines = linesOf(text);
  const next = { ...form };
  for (const [key, a] of Object.entries(profile.kotwice || {})) {
    if (!(key in next) && !LEARN.includes(key)) continue;
    const i = lines.findIndex((l) => letters(l).includes(a.label));
    const line = i < 0 ? "" : lines[i + a.off] || "";
    if (!line) continue;
    let value: any;
    if (isDate(key)) value = datesIn(line)[0];
    else if (isMoney(key)) { const all = amountsIn(line); value = all[a.last ? all.length - 1 : 0]; }
    else value = line.match(/[A-Z0-9][A-Z0-9/_-]*\d[A-Z0-9/_-]*/i)?.[0];
    if (value != null) next[key] = String(value);
  }
  if (profile.nazwa) next[SELLER_KEY[type]] = profile.nazwa;
  if (profile.kategoria) next.receiptCategory = profile.kategoria;
  const mapped = items
    .map((it) => ({ ...it, oryginał: it.oryginał || it.nazwa }))
    .filter((it) => !profile.pomijane?.[productKey(it.oryginał)])
    .map((it) => ({ ...it, ...(profile.produkty?.[productKey(it.oryginał)] || {}) }));
  return { form: next, items: mapped };
}

export async function saveProfile(type: string, form: Record<string, any>, items: any[], originals: any[], text: string) {
  const nip = clean(form.nip);
  if (nip.length !== 10) return;
  const old = (await loadProfile(nip)) || {};
  const lines = linesOf(text);
  const kotwice = { ...(old.kotwice || {}) };
  for (const key of LEARN) {
    const anchor = form[key] ? anchorFor(lines, key, String(form[key])) : null;
    if (anchor) kotwice[key] = anchor;
  }
  const produkty = { ...(old.produkty || {}) };
  const pomijane = { ...(old.pomijane || {}) };
  const kept = new Set<string>();
  for (const it of items) {
    const key = productKey(it.oryginał || it.nazwa);
    if (!key) continue;
    kept.add(key);
    delete pomijane[key];
    produkty[key] = { nazwa: it.nazwa, kategoria: it.kategoria };
  }
  for (const it of originals) {
    const key = productKey(it.nazwa || "");
    if (key && !kept.has(key)) pomijane[key] = true;
  }
  await dbService.set("ocrStoreTemplates", nip, {
    nip, nazwa: form[SELLER_KEY[type]] || old.nazwa || "", kategoria: form.receiptCategory || "Inne",
    kotwice, produkty, pomijane, liczba: (old.liczba || 0) + 1,
  } as any);
}
