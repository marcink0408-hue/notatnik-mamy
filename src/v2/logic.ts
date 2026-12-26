// Czysta logika Notatnika: płatności miesiąca, prognoza, rozpoznawanie tekstu, liczniki.
import { isRealExpense, isPayroll } from "@/lib/bankAggregates";

export type Row = any;
export type Status = "zapłacone" | "do zapłaty" | "po terminie" | "brak danych";
export interface Item {
  key: string; name: string; vendor: string; amount: number; due: string; status: Status;
  source: "szablon" | "rata" | "wykryte"; id?: string; no?: number; month: string;
}
export interface Balance { account: string; balance: number; date: string }

const pad = (n: number) => String(n).padStart(2, "0");
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const zl = (n: number) => n.toLocaleString("pl-PL", { style: "currency", currency: "PLN" });
export const norm = (s: any) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ł/g, "l").replace(/[^a-z0-9]+/g, " ").trim();
export function addMonths(month: string, n: number) {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}
export function dueIn(month: string, day: number) {
  const [y, m] = month.split("-").map(Number);
  return `${month}-${pad(Math.min(Math.max(day || 1, 1), new Date(y, m, 0).getDate()))}`;
}
const median = (a: number[]) => {
  if (!a.length) return 0;
  const s = [...a].sort((x, y) => x - y), h = s.length >> 1;
  return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2;
};
const sum = (a: Row[]) => a.reduce((s, r) => s + (r.kwota || 0), 0);
const days = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) / 864e5;
export const isImportedCopy = (t: Row) => t["źródło"] === "bank" || !!t.signature || !!t.sourceSignature;

// Kategorie codziennych zakupów nie są traktowane jako stałe rachunki.
const NOT_BILLS = new Set(["Zakupy spożywcze", "Drogeria / Zdrowie", "Jedzenie na mieście", "Transport", "Gotówka", "Zakupy online", "Używki", "Spożywcza / gastronomia"]);

export function detectRecurring(expenses: Row[], month: string) {
  const months = [1, 2, 3, 4].map((i) => addMonths(month, -i));
  const groups = new Map<string, Row[]>();
  for (const r of expenses) {
    const key = norm(r.sprzedawca);
    if (!key || NOT_BILLS.has(r.kategoria) || !months.includes(r.data.slice(0, 7))) continue;
    groups.set(key, [...(groups.get(key) || []), r]);
  }
  const out: { key: string; name: string; amount: number; day: number }[] = [];
  groups.forEach((rows, key) => {
    const per = months.map((m) => rows.filter((r) => r.data.startsWith(m))).filter((x) => x.length);
    if (per.length < 3 || per.some((x) => x.length > 2)) return;
    const totals = per.map(sum), mid = median(totals);
    if (totals.some((t) => Math.abs(t - mid) > mid * 0.25)) return;
    out.push({ key, name: rows[0].sprzedawca, amount: mid, day: Math.round(median(rows.map((r) => +r.data.slice(8, 10)))) });
  });
  return out;
}

export function forecast(input: {
  bank: Row[]; manual: Row[]; templates: any[]; obligations: any[]; balances: Balance[]; skippedAccounts: string[]; today: string;
}) {
  const { bank, templates, obligations, today } = input;
  const month = today.slice(0, 7);
  const dataTo = bank.reduce((m, r) => (r.data > m ? r.data : m), "");
  const history = [1, 2, 3, 4, 5, 6].map((i) => addMonths(month, -i)).filter((m) => bank.some((r) => r.data.startsWith(m)));
  const outgoing = bank.filter((r) => r.kierunek === "wydatek");
  const expenses = bank.filter(isRealExpense);
  const items: Item[] = [];

  for (const t of templates) {
    if (!t.aktywny) continue;
    const start: string = t.termin || "";
    let due = "";
    if (t.okres === "raz") {
      if (start && (start.slice(0, 7) === month || (start < today && !t["opłacone"]?.[start.slice(0, 7)]))) due = start;
    } else {
      const step = t.okres === "rok" ? 12 : t.okres === "kwartał" ? 3 : 1;
      const diff = start ? (+month.slice(0, 4) - +start.slice(0, 4)) * 12 + (+month.slice(5) - +start.slice(5, 7)) : 0;
      if (diff >= 0 && diff % step === 0) due = dueIn(month, t["dzieńPłatności"]);
    }
    if (!due || (t.koniec && due > t.koniec)) continue;
    const m = due.slice(0, 7);
    items.push({ key: `t-${t.id}`, id: t.id, name: t.nazwa, vendor: t.sprzedawca || "", amount: +t.kwota || 0, due, month: m,
      status: t["opłacone"]?.[m] ? "zapłacone" : "do zapłaty", source: "szablon" });
  }
  for (const o of obligations) {
    for (const i of o.harmonogram || []) {
      const m = i.data.slice(0, 7);
      if (m > month || (m < month && i.status === "zapłacona")) continue;
      items.push({ key: `o-${o.id}-${i.numer}`, id: o.id, no: i.numer, name: `${o.nazwa} – rata ${i.numer}`, vendor: o.sprzedawca || "",
        amount: +i.kwota || 0, due: i.data, month: m, status: i.status === "zapłacona" ? "zapłacone" : "do zapłaty", source: "rata" });
    }
  }
  const known = templates.map((t) => norm(t.sprzedawca || t.nazwa)).concat(obligations.map((o) => norm(o.sprzedawca || o.nazwa)));
  const detected = detectRecurring(expenses, month);
  for (const d of detected) {
    if (known.some((k) => k && (d.key.includes(k) || k.includes(d.key)))) continue;
    items.push({ key: `w-${d.key}`, name: d.name, vendor: d.name, amount: d.amount, due: dueIn(month, d.day), month, status: "do zapłaty", source: "wykryte" });
  }

  // Jeden przelew opłaca tylko jedną pozycję.
  const used = new Set<Row>();
  for (const it of [...items].sort((a, b) => a.due.localeCompare(b.due))) {
    if (it.status !== "zapłacone") {
      const v = norm(it.vendor);
      const hit = outgoing.find((r) => {
        const inWindow = r.data.startsWith(it.month) || days(r.data, it.due) <= 10 || (it.month < month && r.data > it.due);
        if (used.has(r) || !inWindow) return false;
        const diff = Math.abs(r.kwota - it.amount);
        if (v) return norm(`${r.sprzedawca} ${r.opis}`).includes(v) && diff <= Math.max(10, it.amount * 0.25);
        return diff <= 1 && days(r.data, it.due) <= 7;
      });
      if (hit) { used.add(hit); it.status = "zapłacone"; }
      else if (it.due >= today) it.status = "do zapłaty";
      else it.status = dataTo && Date.parse(dataTo) - Date.parse(it.due) >= 3 * 864e5 ? "po terminie" : "brak danych";
    }
  }
  const visible = items.filter((i) => !(i.month < month && i.status === "zapłacone")).sort((a, b) => a.due.localeCompare(b.due));
  const unpaid = visible.filter((i) => i.status !== "zapłacone").reduce((s, i) => s + i.amount, 0);

  const payrollMonths = history.map((m) => sum(bank.filter((r) => r.data.startsWith(m) && isPayroll(r)))).filter((x) => x > 0);
  const typicalPay = median(payrollMonths);
  const gotPay = sum(bank.filter((r) => r.data.startsWith(month) && isPayroll(r)));
  const expectedPay = gotPay >= typicalPay * 0.8 ? 0 : typicalPay - gotPay;

  const skip = new Set(input.skippedAccounts);
  const D = dataTo.startsWith(month) ? +dataTo.slice(8, 10) : 0;
  const billKeys = new Set(visible.map((i) => norm(i.vendor)).filter(Boolean));
  const otherFlow = median(history.map((m) => bank
    .filter((r) => r.data.startsWith(m) && +r.data.slice(8, 10) > D && !skip.has(r.account) && !isPayroll(r) && !billKeys.has(norm(r.sprzedawca)))
    .reduce((s, r) => s + (r.kierunek === "przychód" ? r.kwota : -r.kwota), 0)));

  const balances = input.balances.filter((b) => !skip.has(b.account));
  const balanceNow = balances.length ? balances.reduce((s, b) => s + b.balance, 0) : null;
  const end = balanceNow === null ? null : balanceNow + expectedPay - unpaid + otherFlow;

  const cash = input.manual.filter((t) => !isImportedCopy(t) && t.status !== "do_uzupelnienia" && t.kierunek === "wydatek");
  const spent = sum(expenses.filter((r) => r.data.startsWith(month))) + sum(cash.filter((r) => r.data.startsWith(month)));
  const typicalSpent = median(history.map((m) => sum(expenses.filter((r) => r.data.startsWith(m) && +r.data.slice(8, 10) <= (D || 31)))));

  return { month, dataTo, items: visible, unpaid, expectedPay, otherFlow, balanceNow, end, spent, typicalSpent, fewData: history.length < 3 };
}

export interface Draft {
  type: "faktura" | "stała" | "kredyt" | "gotówka"; name: string; amount: number; date: string; count: number;
}

const toNumber = (s: string) => +s.replace(/[\s\u00a0]/g, "").replace(",", ".");
const AMOUNT = /(\d{1,3}(?:[ \u00a0]\d{3})+|\d+)([.,]\d{2})?\s*(zł|zl|pln)|(\d{1,3}(?:[ \u00a0]\d{3})+|\d+),\d{2}(?!\d)/gi;
const DATE = /\b(\d{4})-(\d{2})-(\d{2})\b|\b(\d{1,2})[.\/-](\d{1,2})[.\/-](\d{4})\b/g;
const iso = (m: RegExpMatchArray) => (m[1] ? `${m[1]}-${m[2]}-${m[3]}` : `${m[6]}-${pad(+m[5])}-${pad(+m[4])}`);

/** Jeden blok tekstu (oddzielony pustą linią) = jedna pozycja. */
export function parseText(text: string, today: string): Draft[] {
  return text.split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean).map((block) => {
    const low = block.toLowerCase();
    const noDates = block.replace(DATE, " ");
    const key = noDates.match(/(?:do zapłaty|kwota|razem|należność|rata)[^\d\n]{0,20}((?:\d{1,3}(?:[ \u00a0]\d{3})+|\d+)(?:[.,]\d{2})?)\s*(?:zł|zl|pln)?/i);
    const all = [...noDates.matchAll(AMOUNT)].map((m) => toNumber(m[0].replace(/zł|zl|pln/i, "")));
    const count = +(low.match(/(\d{1,3})\s*rat/)?.[1] || 0);
    const amount = key && !/^\s*rat/i.test(noDates.slice((key.index || 0) + key[0].length)) ? toNumber(key[1]) : all[0] || 0;
    const due = block.match(/(?:termin|płatn|do dnia|pierwsza)[^\d\n]{0,30}((?:\d{4}-\d{2}-\d{2})|(?:\d{1,2}[.\/-]\d{1,2}[.\/-]\d{4}))/i);
    const dates = [...(due ? due[1] : block).matchAll(DATE)].map(iso);
    const day = low.match(/(?:do|dnia)\s+(\d{1,2})\.?\s*(?:dnia\s*)?(?:każdego|co)\b/)?.[1];
    const type: Draft["type"] = /kredyt|pożyczk|\brat(a|y)?\b|\d+\s*rat/.test(low) ? "kredyt"
      : /abonament|miesięczn|co miesiąc|każdego miesiąca|czynsz|umowa/.test(low) ? "stała"
      : /paragon|gotówk|wydał|kupi/.test(low) ? "gotówka" : "faktura";
    const label = block.match(/(?:sprzedawca|odbiorca|wystawca|firma|nazwa)\s*:\s*(.+)/i)?.[1];
    const name = (label || block.split("\n")[0].split(/,|\brata\b|\bdo \d/i)[0]).replace(DATE, "").replace(AMOUNT, "").replace(/\s{2,}/g, " ").replace(/[,;:\-–\s]+$/, "").slice(0, 60).trim();
    const date = dates[dates.length - 1] || (day ? dueIn(today.slice(0, 7), +day) : today);
    return { type, name: name || "Bez nazwy", amount, date, count: count || (type === "kredyt" ? 12 : 0) };
  });
}

export function installments(d: Draft) {
  return Array.from({ length: d.count }, (_, i) => ({
    numer: i + 1, kwota: d.amount, data: dueIn(addMonths(d.date.slice(0, 7), i), +d.date.slice(8, 10)), status: "oczekuje",
  }));
}

// Liczniki – wzory z kalkulatorów w repozytorium marcin-platform.
export const MEDIA = {
  prad: { label: "Prąd", fields: { start: "2026-11-20", odczyt: "2026-12-04", koniec: "2026-12-04", p1: 14094.8, c1: 14128.5, p2: 317.4, c2: 348.4, p3: 1646.1, c3: 1749.2, s1: 0.487, s2: 0.795, s3: 0.435, d1: 0.2638, d2: 0.4333, d3: 0.0827, stale: 43.08, vat: 23 } },
  gaz: { label: "Gaz", fields: { start: "2026-10-30", odczyt: "2026-11-30", p1: 2470, c1: 2595, wsp: 11.307, paliwo: 0.19729, dystr: 0.06766, stale: 23.25, vat: 23 } },
  woda: { label: "Woda", fields: { start: "2026-07-01", odczyt: "2026-11-07", koniec: "2026-12-31", p1: 252, c1: 294.6, zaliczka: 60, cena: 14.81 } },
} as const;

export function mediaForecast(kind: keyof typeof MEDIA, f: any) {
  const d = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
  const n = (k: string) => +String(f[k] ?? 0).replace(",", ".") || 0;
  const use = (i: number) => Math.max(0, n(`c${i}`) - n(`p${i}`));
  if (kind === "gaz") {
    const passed = Math.max(1, d(f.start, f.odczyt));
    const last = new Date(+f.odczyt.slice(0, 4), +f.odczyt.slice(5, 7), 0).getDate();
    const units = (use(1) / passed) * (passed + last - +f.odczyt.slice(8, 10));
    const cost = (units * n("wsp") * (n("paliwo") + n("dystr")) + n("stale")) * (1 + n("vat") / 100);
    return { units, cost, unit: "m³" };
  }
  const total = Math.max(1, d(f.start, f.koniec) + (kind === "woda" ? 1 : 0));
  const passed = Math.min(total, Math.max(1, d(f.start, f.odczyt)));
  const ratio = total / passed;
  if (kind === "woda") {
    const units = use(1) * ratio;
    return { units, cost: (units - n("zaliczka")) * n("cena"), unit: "m³" };
  }
  const units = (use(1) + use(2) + use(3)) * ratio;
  const net = [1, 2, 3].reduce((s, i) => s + use(i) * ratio * (n(`s${i}`) + n(`d${i}`)), 0) + n("stale");
  return { units, cost: net * (1 + n("vat") / 100), unit: "kWh" };
}

export const vendorFrom = (name: string) => name.replace(/\b(faktura|rachunek|abonament|kredyt|pożyczka|umowa|rata|czynsz|paragon)\b/gi, "").replace(/\s{2,}/g, " ").trim();
