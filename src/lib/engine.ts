// Notatnik Mamy – silnik obliczeń (engine.ts).
// Czyste funkcje: expandRecurring, expandObligations, reconcile, computeBudget, computeAnalysis.
// Żadnych efektów ubocznych, żadnego podwajania kosztów.

import type {
  Transaction, RecurringTemplate, Obligation, Warranty, ReceiptItem, ProductAlias, TransactionStatus,
} from "./types";
import { formatPLN } from "@/utils/format";
import { toLocalYMD } from "@/utils/date";

const monthKey = (dateISO: string): string => dateISO.slice(0, 7); // YYYY-MM

const isConfirmed = (status: TransactionStatus): boolean => status === "potwierdzony";

function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

function clampDay(day: number, year: number, month: number): number {
  return Math.min(Math.max(day, 1), daysInMonth(year, month));
}

function dayKeyFor(year: number, month: number, day: number): string {
  const d = new Date(year, month - 1, clampDay(day, year, month));
  return toLocalYMD(d);
}

// ---------- Rozwijanie szablonów cyklicznych ----------
export function expandRecurring(
  templates: RecurringTemplate[],
  transactions: Transaction[],
  fromMonth: string,
  toMonth: string
): Array<{ id: string; templateId: string; nazwa: string; kwota: number; data: string; kategoria?: string; sprzedawca?: string; źródło: "szablon" }> {
  const out: Array<{ id: string; templateId: string; nazwa: string; kwota: number; data: string; kategoria?: string; sprzedawca?: string; źródło: "szablon" }> = [];

  const [fy, fm] = fromMonth.split("-").map(Number);
  const [ty, tm] = toMonth.split("-").map(Number);
  let cursorY = fy;
  let cursorM = fm;

  for (const t of templates) {
    if (!t.aktywny) continue;
    let y = cursorY, m = cursorM;
    while (y < ty || (y === ty && m <= tm)) {
      const data = dayKeyFor(y, m, t.dzieńPłatności);
      const mk = data.slice(0, 7);
      if (mk >= fromMonth && mk <= toMonth) {
        const jużZapłacone = transactions.some(tr =>
          tr.templateId === t.id && tr.status === "potwierdzony" && monthKey(tr.data) === mk
        );
        if (!jużZapłacone) {
          out.push({
            id: `rec-${t.id}-${mk}`,
            templateId: t.id,
            nazwa: t.nazwa,
            kwota: t.kwota,
            data,
            kategoria: t.kategoria,
            sprzedawca: t.sprzedawca,
            źródło: "szablon",
          });
        }
      }
      if (t.okres === "miesiąc") {
        if (m === 12) { y += 1; m = 1; } else { m += 1; }
      } else if (t.okres === "kwartał") {
        m += 3;
        while (m > 12) { m -= 12; y += 1; }
      } else if (t.okres === "rok") {
        y += 1;
      }
    }
  }
  return out;
}

// ---------- Rozwijanie zobowiązań (harmonogram rat) ----------
export function expandObligations(
  obligations: Obligation[],
  transactions: Transaction[],
  fromMonth: string,
  toMonth: string
): Array<{ id: string; obligationId: string; nazwa: string; kwota: number; data: string; numerRaty: number; źródło: "obligation" }> {
  const out: Array<{ id: string; obligationId: string; nazwa: string; kwota: number; data: string; numerRaty: number; źródło: "obligation" }> = [];

  for (const o of obligations) {
    for (const inst of o.harmonogram) {
      if (inst.status !== "oczekuje" && inst.status !== "zaległa") continue;
      const mk = inst.data.slice(0, 7);
      if (mk < fromMonth || mk > toMonth) continue;

      const jużZapłacona = transactions.some(tr =>
        tr.obligationId === o.id && tr.status === "potwierdzony" && monthKey(tr.data) === mk
      );
      const powiązana = inst.powiązanaTransakcjaId ? transactions.find(t => t.id === inst.powiązanaTransakcjaId) : undefined;
      if (jużZapłacona || powiązana) continue;

      out.push({
        id: `obl-${o.id}-${inst.numer}`,
        obligationId: o.id,
        nazwa: o.nazwa,
        kwota: inst.kwota,
        data: inst.data,
        numerRaty: inst.numer,
        źródło: "obligation",
      });
    }
  }
  return out;
}

// ---------- Reconcile ----------
export interface ReconcileMatch {
  transakcja: Transaction;
  powiązaneZ: "szablon" | "obligation";
  źródłoId: string;
  nazwaŹródła: string;
}

const kwotaZbliżona = (a: number, b: number, tolerancjaRel = 0.1, tolerancjaAbs = 10): boolean => {
  const diff = Math.abs(a - b);
  return diff <= tolerancjaAbs || diff <= Math.max(a, b) * tolerancjaRel;
};

export function reconcile(
  transactions: Transaction[],
  templates: RecurringTemplate[],
  obligations: Obligation[]
): ReconcileMatch[] {
  const matches: ReconcileMatch[] = [];
  const matchedTransactionIds = new Set<string>();

  // Etap 1: dopasowanie po templateId / obligationId (transakcja już ma przypisane źródło)
  for (const t of transactions) {
    if (t.status !== "potwierdzony") continue;
    if (t.templateId) {
      const tmpl = templates.find(tm => tm.id === t.templateId);
      if (tmpl) {
        matches.push({ transakcja: t, powiązaneZ: "szablon", źródłoId: t.templateId, nazwaŹródła: tmpl.nazwa });
        matchedTransactionIds.add(t.id);
      }
    }
    if (t.obligationId) {
      const obl = obligations.find(o => o.id === t.obligationId);
      if (obl) {
        matches.push({ transakcja: t, powiązaneZ: "obligation", źródłoId: t.obligationId, nazwaŹródła: obl.nazwa });
        matchedTransactionIds.add(t.id);
      }
    }
  }

  // Etap 2: dopasowanie transakcji bez przypisanego źródła do prognoz po okresie i zbliżonej kwocie
  const recurring = expandRecurring(templates, transactions, "1900-01", "2100-12");
  const obligationsExpanded = expandObligations(obligations, transactions, "1900-01", "2100-12");

  const prognozy = [
    ...recurring.map(r => ({ ...r, typ: "szablon" as const, źródłoId: r.templateId, nazwaŹródła: r.nazwa })),
    ...obligationsExpanded.map(o => ({ ...o, typ: "obligation" as const, źródłoId: o.obligationId, nazwaŹródła: o.nazwa })),
  ];

  for (const t of transactions) {
    if (t.status !== "potwierdzony") continue;
    if (matchedTransactionIds.has(t.id)) continue;
    if (t.templateId || t.obligationId) continue;

    const mk = monthKey(t.data);
    const kandydaci = prognozy.filter(p => p.data.slice(0, 7) === mk && kwotaZbliżona(p.kwota, t.kwota));
    if (kandydaci.length > 0) {
      const najlepszy = kandydaci[0];
      matches.push({
        transakcja: t,
        powiązaneZ: najlepszy.typ,
        źródłoId: najlepszy.źródłoId,
        nazwaŹródła: najlepszy.nazwaŹródła,
      });
      matchedTransactionIds.add(t.id);
    }
  }

  return matches;
}

// ---------- Budżet ----------
export interface BudgetResult {
  miesiąc: string;
  prognozowanePrzychody: number;
  wydatkiCykliczne: number;
  raty: number;
  rachunki: number;
  pozostałyBudżet: number;
  liczbaPominiętych: number;
  pominięte: Transaction[];
  nadchodzące: Array<{ nazwa: string; kwota: number; data: string; typ: "szablon" | "obligation" | "rachunek" }>;
}

export function computeBudget(
  month: string,
  data: {
    transactions: Transaction[];
    templates: RecurringTemplate[];
    obligations: Obligation[];
    warranties: Warranty[];
  }
): BudgetResult {
  const { transactions, templates, obligations } = data;
  const confirmed = transactions.filter(t => isConfirmed(t.status));
  const pominięte = transactions.filter(t => t.status !== "potwierdzony");

  const prognozowanePrzychody = confirmed
    .filter(t => t.kierunek === "przychód" && monthKey(t.data) === month)
    .reduce((a, t) => a + t.kwota, 0);

  const recurring = expandRecurring(templates, transactions, month, month);
  const wydatkiCykliczne = recurring.reduce((a, r) => a + r.kwota, 0);

  const obligationsExpanded = expandObligations(obligations, transactions, month, month);
  const raty = obligationsExpanded.reduce((a, r) => a + r.kwota, 0);

  const rachunki = recurring.filter(r => r.kategoria === "Rachunki i media" || r.kategoria === "Rachunki").reduce((a, r) => a + r.kwota, 0);

  const pozostałyBudżet = prognozowanePrzychody - wydatkiCykliczne - raty - rachunki;

  const nadchodzące = [
    ...recurring.map(r => ({ nazwa: r.nazwa, kwota: r.kwota, data: r.data, typ: "szablon" as const })),
    ...obligationsExpanded.map(r => ({ nazwa: r.nazwa, kwota: r.kwota, data: r.data, typ: "obligation" as const })),
  ].sort((a, b) => a.data.localeCompare(b.data));

  return {
    miesiąc: month,
    prognozowanePrzychody,
    wydatkiCykliczne,
    raty,
    rachunki,
    pozostałyBudżet,
    liczbaPominiętych: pominięte.length,
    pominięte,
    nadchodzące,
  };
}

// ---------- Analiza ----------
export interface CategorySum { nazwa: string; kwota: number; liczba: number; }
export interface ShopSum { sklep: string; kwota: number; liczba: number; }
export interface ProductSum { produkt: string; kwota: number; liczba: number; kategoria: string; }

export interface AnalysisResult {
  okres: string;
  wydatkiŁącznie: number;
  przychodyŁącznie: number;
  bilans: number;
  wydatkiWgKategorii: CategorySum[];
  wydatkiWgSklepów: ShopSum[];
  produktyNajczęstsze: ProductSum[];
  produktyNajdroższe: ProductSum[];
  wydatkiWChasie: Array<{ miesiąc: string; wydatki: number; przychody: number }>;
  internetVsStacjonarny: { internet: number; stacjonarny: number };
  możliweOszczędności: Array<{ typ: "kategoria" | "produkt" | "subskrypcja"; nazwa: string; kwota: number; liczba: number; rekomendacja: string }>;
}

export function computeAnalysis(
  period: string,
  data: {
    transactions: Transaction[];
    receiptItems: ReceiptItem[];
    templates: RecurringTemplate[];
    obligations: Obligation[];
    aliases: ProductAlias[];
  }
): AnalysisResult {
  const { transactions, receiptItems } = data;
  const confirmed = transactions.filter(t => isConfirmed(t.status));
  const wydatki = confirmed.filter(t => t.kierunek === "wydatek");
  const przychody = confirmed.filter(t => t.kierunek === "przychód");

  const filterByPeriod = (arr: Transaction[]) =>
    period === "wszechczas" ? arr : arr.filter(t => monthKey(t.data) === period);

  const e = filterByPeriod(wydatki);
  const i = filterByPeriod(przychody);

  const wydatkiŁącznie = e.reduce((a, t) => a + t.kwota, 0);
  const przychodyŁącznie = i.reduce((a, t) => a + t.kwota, 0);
  const bilans = przychodyŁącznie - wydatkiŁącznie;

  const catMap = new Map<string, { kwota: number; liczba: number }>();
  e.forEach(t => {
    const c = catMap.get(t.kategoria) || { kwota: 0, liczba: 0 };
    catMap.set(t.kategoria, { kwota: c.kwota + t.kwota, liczba: c.liczba + 1 });
  });
  const wydatkiWgKategorii = Array.from(catMap.entries())
    .map(([nazwa, v]) => ({ nazwa, kwota: v.kwota, liczba: v.liczba }))
    .sort((a, b) => b.kwota - a.kwota);

  const shopMap = new Map<string, { kwota: number; liczba: number }>();
  e.forEach(t => {
    const s = t.sprzedawca || "Nieznany";
    const c = shopMap.get(s) || { kwota: 0, liczba: 0 };
    shopMap.set(s, { kwota: c.kwota + t.kwota, liczba: c.liczba + 1 });
  });
  const wydatkiWgSklepów = Array.from(shopMap.entries())
    .map(([sklep, v]) => ({ sklep, kwota: v.kwota, liczba: v.liczba }))
    .sort((a, b) => b.kwota - a.kwota);

  const productMap = new Map<string, { kwota: number; liczba: number; kategoria: string }>();
  receiptItems.forEach(it => {
    const c = productMap.get(it.nazwa) || { kwota: 0, liczba: 0, kategoria: it.kategoria };
    productMap.set(it.nazwa, { kwota: c.kwota + (it.ilość * it.cena), liczba: c.liczba + 1, kategoria: it.kategoria });
  });
  const produktyLista = Array.from(productMap.entries())
    .map(([produkt, v]) => ({ produkt, kwota: v.kwota, liczba: v.liczba, kategoria: v.kategoria }));
  const produktyNajczęstsze = [...produktyLista].sort((a, b) => b.liczba - a.liczba).slice(0, 10);
  const produktyNajdroższe = [...produktyLista].sort((a, b) => b.kwota - a.kwota).slice(0, 10);

  const monthMap = new Map<string, { wydatki: number; przychody: number }>();
  confirmed.forEach(t => {
    const mk = monthKey(t.data);
    const c = monthMap.get(mk) || { wydatki: 0, przychody: 0 };
    if (t.kierunek === "wydatek") c.wydatki += t.kwota;
    else c.przychody += t.kwota;
    monthMap.set(mk, c);
  });
  const wydatkiWChasie = Array.from(monthMap.entries())
    .map(([miesiąc, v]) => ({ miesiąc, wydatki: v.wydatki, przychody: v.przychody }))
    .sort((a, b) => a.miesiąc.localeCompare(b.miesiąc));

  let internet = 0, stacjonarny = 0;
  e.forEach(t => {
    if (t.kanal === "internet") internet += t.kwota;
    else stacjonarny += t.kwota;
  });

  const możliweOszczędności: AnalysisResult["możliweOszczędności"] = [];
  wydatkiWgKategorii.slice(0, 5).forEach(cat => {
    możliweOszczędności.push({
      typ: "kategoria",
      nazwa: cat.nazwa,
      kwota: cat.kwota,
      liczba: cat.liczba,
      rekomendacja: `Rozważ ograniczenie wydatków w kategorii ${cat.nazwa} (${formatPLN(cat.kwota)} w okresie).`,
    });
  });
  produktyNajdroższe.slice(0, 5).forEach(prod => {
    możliweOszczędności.push({
      typ: "produkt",
      nazwa: prod.produkt,
      kwota: prod.kwota,
      liczba: prod.liczba,
      rekomendacja: `Produkt ${prod.produkt} kosztuje łącznie ${formatPLN(prod.kwota)} – sprawdź tańsze alternatywy.`,
    });
  });

  return {
    okres: period,
    wydatkiŁącznie,
    przychodyŁącznie,
    bilans,
    wydatkiWgKategorii,
    wydatkiWgSklepów,
    produktyNajczęstsze,
    produktyNajdroższe,
    wydatkiWChasie,
    internetVsStacjonarny: { internet, stacjonarny },
    możliweOszczędności,
  };
}

// ---------- Formatowanie ----------
export function money(v: number): string {
  return formatPLN(v);
}