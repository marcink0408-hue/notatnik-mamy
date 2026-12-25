// Notatnik Mamy – jeden wspólny mechanizm obliczeń dla danych bankowych.
// Źródłem prawdy dla sklasyfikowanych transakcji bankowych jest ZESTAWIENIA → Firebase
// (notatnik_mamy/bank_data/transactions). Notatnik Mamy pobiera te dane przez bankData.ts
// i normalizuje je w store.ts (osobny stan bankTransactions, deduplikacja po sourceSignature).
//
// Ten plik udostępnia funkcje obliczeniowe używane przez Pulpit, Analizę, Budżet
// oraz Bank / Wyciągi – żeby każdy moduł liczył te same dane tymi samymi regułami.
//
// Reguły zgodne z semantyką ZESTAWIENIA (nie tworzymy nowych reguł klasyfikacji):
//  - wydatki rzeczywiste = wydatek, bez transferów i Smart Saver
//  - przychody = przychód, bez transferów, Smart Saver i Wypłaty (wynagrodzenie osobno)
//  - transfery, Smart Saver, spłata karty, wypłata gotówki – osobne pozycje
//  - nigdy nie sumujemy transakcji razem z agregatami opisującymi te same operacje

import type { BankTransaction } from "./bankTypes";
import type { Transaction } from "./types";

export const EXCLUDED_FROM_REAL = new Set([
  "Smart Saver",
  "Transfer własny",
  "Transfer rodzinny",
  "Transfer bankowy",
  "Spłata karty",
  "Ignoruj",
]);

export const EXCLUDED_FROM_INCOME = new Set([
  "Smart Saver",
  "Transfer własny",
  "Transfer rodzinny",
  "Transfer bankowy",
  "Spłata karty",
  "Wypłata",
  "Ignoruj",
]);

export type EconomicClass =
  | "realny_wydatek"
  | "realny_przychod"
  | "wynagrodzenie"
  | "przelew_wlasny"
  | "oszczednosci"
  | "transfer_rodzinny"
  | "obsluga_dlugu"
  | "niejednoznaczne";

// Wspólna klasyfikacja ekonomiczna dla całej aplikacji.
// Każda transakcja ma dokładnie jedną klasę ekonomiczną. Klasa pochodzi z
// kategorii źródłowej ZESTAWIENIA (kategoria/finalCategory) i nie jest
// nadpisywana przez NOTATNIK MAMY.
export function ekonomicznaKategoria(t: any): EconomicClass {
  const kat = t.kategoria || "";
  const kier = t.kierunek || "";
  if (kat === "Smart Saver" || t.isSmartSaver === true) return "oszczednosci";
  if (kat === "Transfer rodzinny") return "transfer_rodzinny";
  if (kat === "Transfer własny" || kat === "Transfer bankowy") return "przelew_wlasny";
  if (kat === "Spłata karty") return "obsluga_dlugu";
  if (kier === "wydatek" && !EXCLUDED_FROM_REAL.has(kat)) return "realny_wydatek";
  if (kier === "przychód" && kat === "Wypłata") return "wynagrodzenie";
  if (kier === "przychód" && !EXCLUDED_FROM_INCOME.has(kat)) return "realny_przychod";
  return "niejednoznaczne";
}

export const isRealExpense = (t: any): boolean =>
  ekonomicznaKategoria(t) === "realny_wydatek";

export const isRealIncome = (t: any): boolean =>
  ekonomicznaKategoria(t) === "realny_przychod";

export const isPayroll = (t: any): boolean =>
  t.kierunek === "przychód" && t.kategoria === "Wypłata";

export const isSmartSaver = (t: any): boolean =>
  t.isSmartSaver === true || t.kategoria === "Smart Saver";

export const isSmartSaverOut = (t: any): boolean =>
  isSmartSaver(t) && t.kierunek === "wydatek";

export const isSmartSaverIn = (t: any): boolean =>
  isSmartSaver(t) && t.kierunek === "przychód";

export const isFamilyTransfer = (t: any): boolean =>
  ekonomicznaKategoria(t) === "transfer_rodzinny";

export const isTransferOwn = (t: any): boolean =>
  ekonomicznaKategoria(t) === "przelew_wlasny";

export const isDebtPayment = (t: any): boolean =>
  ekonomicznaKategoria(t) === "obsluga_dlugu";

export const isAmbiguous = (t: any): boolean =>
  ekonomicznaKategoria(t) === "niejednoznaczne";

// Czy transakcja kwalifikuje się do realnych wydatków konsumpcyjnych
// (używane w Budżecie, Analizie, Pulpicie – bez transferów i oszczędności).
export const isConsumerExpense = (t: any): boolean => isRealExpense(t);

// Czy transakcja kwalifikuje się do realnych przychodów (bez transferów,
// Smart Saver i Wypłaty – Wypłata pokazywana jest osobno jako wynagrodzenie).
export const isConsumerIncome = (t: any): boolean => isRealIncome(t);

function sum(arr: any[]): number {
  return arr.reduce((a, t) => a + Math.abs(t.kwota || 0), 0);
}

export interface UnifiedData {
  manualTransactions: Transaction[];
  bankTransactions: BankTransaction[];
}

export interface BankKPI {
  payroll: number;
  incomeAll: number;
  spendReal: number;
  smartSaverOut: number;
  smartSaverIn: number;
  familyTransfers: number;
  count: number;
}

export function computeFamilyTransfers(rows: any[]): { wplywy: number; wyplywy: number; bilans: number } {
  const familyRows = rows.filter(isFamilyTransfer);
  const wplywy = familyRows.filter((r) => r.kierunek === "przychód").reduce((s, r) => s + Math.abs(r.kwota || 0), 0);
  const wyplywy = familyRows.filter((r) => r.kierunek === "wydatek").reduce((s, r) => s + Math.abs(r.kwota || 0), 0);
  return { wplywy, wyplywy, bilans: wplywy - wyplywy };
}

export function computeBankKPI(rows: BankTransaction[]): BankKPI {
  const payroll = rows.filter(isPayroll).reduce((s, r) => s + r.kwota, 0);
  const incomeAll = rows.filter(isRealIncome).reduce((s, r) => s + r.kwota, 0);
  const spendReal = rows.filter(isRealExpense).reduce((s, r) => s + Math.abs(r.kwota || 0), 0);
  const smartSaverOut = rows.filter(isSmartSaverOut).reduce((s, r) => s + Math.abs(r.kwota || 0), 0);
  const smartSaverIn = rows
    .filter((r) => (r.isSmartSaver || r.kategoria === "Smart Saver") && r.kierunek === "przychód")
    .reduce((s, r) => s + r.kwota, 0);
  const familyTransfers = computeFamilyTransfers(rows).bilans;

  return { payroll, incomeAll, spendReal, smartSaverOut, smartSaverIn, familyTransfers, count: rows.length };
}

export interface BudgetBankResult {
  miesiąc: string;
  wydatkiRzeczywiste: number;
  wydatkiWgKategorii: Array<{ kategoria: string; kwota: number; liczba: number }>;
  przychodyRzeczywiste: number;
  wynagrodzenie: number;
}

export function computeBudgetBank(
  data: UnifiedData,
  miesiąc: string
): BudgetBankResult {
  const { manualTransactions, bankTransactions } = data;
  const inMonth = (t: any) => t.data.slice(0, 7) === miesiąc;

  const bankWydatki = bankTransactions.filter(inMonth).filter(isRealExpense);
  const manualWydatki = manualTransactions.filter(inMonth).filter((t) => t.kierunek === "wydatek");
  const wydatkiRzeczywiste = sum(bankWydatki) + sum(manualWydatki);

  const catMap = new Map<string, { kwota: number; liczba: number }>();
  [...bankWydatki, ...manualWydatki].forEach((t) => {
    const c = catMap.get(t.kategoria) || { kwota: 0, liczba: 0 };
    catMap.set(t.kategoria, { kwota: c.kwota + t.kwota, liczba: c.liczba + 1 });
  });
  const wydatkiWgKategorii = Array.from(catMap.entries())
    .map(([kategoria, v]) => ({ kategoria, kwota: v.kwota, liczba: v.liczba }))
    .sort((a, b) => b.kwota - a.kwota);

  const bankPrzychody = bankTransactions.filter(inMonth).filter(isRealIncome);
  const manualPrzychody = manualTransactions.filter(inMonth).filter((t) => t.kierunek === "przychód");
  const przychodyRzeczywiste = sum(bankPrzychody) + sum(manualPrzychody);

  const wynagrodzenie = sum(bankTransactions.filter(inMonth).filter(isPayroll));

  return {
    miesiąc,
    wydatkiRzeczywiste,
    wydatkiWgKategorii,
    przychodyRzeczywiste,
    wynagrodzenie,
  };
}

export function getAllUniqueBankTransactions(bankTransactions: BankTransaction[]): BankTransaction[] {
  const bySource = new Map<string, BankTransaction>();
  for (const bt of bankTransactions) {
    const key = bt.signature || bt.originalTxId || "";
    if (key) bySource.set(key, bt);
    else bySource.set(bt.signature || bt.originalTxId || "", bt);
  }
  return Array.from(bySource.values());
}

// ---------- Statystyki Pulpitu ----------

export interface DashboardStats {
  miesiąc: string;
  transakcjeBankowe: number;
  liczbaWszystkichTransakcji: number;
  wydatki: number;
  przychody: number;
  przychodyPozaplacowe: number;
  wynagrodzenie: number;
  wplywyRazem: number;
  bilans: number;
  oszczędności: number;
  zadłużenie: number;
  smartSaverOdłożone: number;
  transferyRodzinneBilans: number;
  wydatkiWgKategorii: Array<{ nazwa: string; kwota: number; liczba: number }>;
  przychodyWgZrodel: Array<{ nazwa: string; kwota: number; liczba: number }>;
  najnowszeTransakcje: any[];
  podsumowanieMiesięczne: Array<{ miesiąc: string; przychody: number; wydatki: number; bilans: number }>;
}

export function computeDashboardStats(
  data: UnifiedData,
  obligations: any[],
  miesiąc: string
): DashboardStats {
  const { manualTransactions, bankTransactions } = data;
  const m = miesiąc;
  const inMonth = (t: any) => !m || m === "wszechczas" ? true : t.data.slice(0, 7) === m;

  const bankInMonth = bankTransactions.filter(inMonth);
  const manualInMonth = manualTransactions.filter(inMonth);

  const manualWydatki = manualInMonth.filter((t) => t.kierunek === "wydatek");
  const bankWydatki = bankInMonth.filter(isRealExpense);
  const wydatki = sum(manualWydatki) + sum(bankWydatki);

  const manualPrzychody = manualInMonth.filter((t) => t.kierunek === "przychód");
  const bankPrzychody = bankInMonth.filter(isRealIncome);
  const przychodyPozaplacowe = sum(manualPrzychody) + sum(bankPrzychody);
  const przychody = przychodyPozaplacowe;

  const wynagrodzenie = sum(bankInMonth.filter(isPayroll));
  const wplywyRazem = przychodyPozaplacowe + wynagrodzenie;
  const bilans = wplywyRazem - wydatki;

  const smartSaverOdłożone = sum(bankInMonth.filter(isSmartSaverOut));
  const manualOszczędności = manualInMonth.filter(
    (t) => t.kierunek === "oszczędności" || (t.kategoria === "Oszczędności" && t.kierunek === "przychód")
  );
  const oszczędności = smartSaverOdłożone + sum(manualOszczędności);

  const zadłużenie = (obligations || []).reduce(
    (a, o) => a + (o.pozostałeRat || o.saldo || 0),
    0
  );

  const transferyRodzinneBilans = computeFamilyTransfers(bankInMonth.filter(isFamilyTransfer)).bilans;

  const catMap = new Map<string, { kwota: number; liczba: number }>();
  [...manualWydatki, ...bankWydatki].forEach((t) => {
    const c = catMap.get(t.kategoria) || { kwota: 0, liczba: 0 };
    catMap.set(t.kategoria, { kwota: c.kwota + t.kwota, liczba: c.liczba + 1 });
  });
  const wydatkiWgKategorii = Array.from(catMap.entries())
    .map(([nazwa, v]) => ({ nazwa, kwota: v.kwota, liczba: v.liczba }))
    .sort((a, b) => b.kwota - a.kwota);

  const srcMap = new Map<string, { kwota: number; liczba: number }>();
  [...manualPrzychody, ...bankPrzychody, ...bankInMonth.filter(isPayroll)].forEach((t) => {
    const key = t.sprzedawca || t.kategoria || "Nieznany";
    const c = srcMap.get(key) || { kwota: 0, liczba: 0 };
    srcMap.set(key, { kwota: c.kwota + t.kwota, liczba: c.liczba + 1 });
  });
  const przychodyWgZrodel = Array.from(srcMap.entries())
    .map(([nazwa, v]) => ({ nazwa, kwota: v.kwota, liczba: v.liczba }))
    .sort((a, b) => b.kwota - a.kwota);

  const najnowsze = [...manualTransactions, ...bankTransactions]
    .filter((t) => t.status !== "do_uzupelnienia" || !t.status)
    .sort((a, b) => String(b.data || "").localeCompare(String(a.data || "")))
    .slice(0, 8);

  const allMonths = new Set<string>();
  [...manualTransactions, ...bankTransactions].forEach((t) => {
    if (t.data) allMonths.add(t.data.slice(0, 7));
  });
  const podsumowanieMiesięczne = Array.from(allMonths)
    .sort()
    .reverse()
    .slice(0, 12)
    .map((mk) => {
      const b = bankTransactions.filter((t) => t.data.slice(0, 7) === mk);
      const man = manualTransactions.filter((t) => t.data.slice(0, 7) === mk);
      const inc = sum(man.filter((t) => t.kierunek === "przychód")) + sum(b.filter(isRealIncome)) + sum(b.filter(isPayroll));
      const exp = sum(man.filter((t) => t.kierunek === "wydatek")) + sum(b.filter(isRealExpense));
      return { miesiąc: mk, przychody: inc, wydatki: exp, bilans: inc - exp };
    });

  return {
    miesiąc: m,
    transakcjeBankowe: bankTransactions.length,
    liczbaWszystkichTransakcji: manualTransactions.length + bankTransactions.length,
    wydatki,
    przychody,
    przychodyPozaplacowe,
    wynagrodzenie,
    wplywyRazem,
    bilans,
    oszczędności,
    zadłużenie,
    smartSaverOdłożone,
    transferyRodzinneBilans,
    wydatkiWgKategorii,
    przychodyWgZrodel,
    najnowszeTransakcje: najnowsze,
    podsumowanieMiesięczne,
  };
}



// ---------- Analiza (wspólna dla zakładki Analiza) ----------

export interface AnalysisBankResult {
  okres: string;
  wydatkiŁącznie: number;
  przychodyŁącznie: number;
  bilans: number;
  wydatkiWgKategorii: Array<{ nazwa: string; kwota: number; liczba: number }>;
  wydatkiWgSklepów: Array<{ sklep: string; kwota: number; liczba: number }>;
  przychodyWgZrodel: Array<{ nazwa: string; kwota: number; liczba: number }>;
  transferyRodzinne: number;
  smartSaverOdłożone: number;
  wydatkiWChasie: Array<{ miesiąc: string; wydatki: number; przychody: number }>;
  kontrahenci: Array<{ nazwa: string; kwota: number; liczba: number; kierunek: "in" | "out" }>;
}

export function computeAnalysisBank(
  data: UnifiedData,
  okres: string
): AnalysisBankResult {
  const { manualTransactions, bankTransactions } = data;
  const allTx = [...manualTransactions, ...bankTransactions];

  const confirmed = allTx.filter((t) => t.status !== "do_uzupelnienia" || !t.status);
  const wydatki = confirmed.filter((t) => t.kierunek === "wydatek");
  const przychody = confirmed.filter((t) => t.kierunek === "przychód");

  const filterByPeriod = (arr: any[]) =>
    okres === "wszechczas" ? arr : arr.filter((t) => t.data.slice(0, 7) === okres);

  const e = filterByPeriod(wydatki);
  const i = filterByPeriod(przychody);

  const wydatkiŁącznie = sum(e);
  const przychodyŁącznie = sum(i);
  const bilans = przychodyŁącznie - wydatkiŁącznie;

  const catMap = new Map<string, { kwota: number; liczba: number }>();
  e.forEach((t) => {
    const c = catMap.get(t.kategoria) || { kwota: 0, liczba: 0 };
    catMap.set(t.kategoria, { kwota: c.kwota + t.kwota, liczba: c.liczba + 1 });
  });
  const wydatkiWgKategorii = Array.from(catMap.entries())
    .map(([nazwa, v]) => ({ nazwa, kwota: v.kwota, liczba: v.liczba }))
    .sort((a, b) => b.kwota - a.kwota);

  const shopMap = new Map<string, { kwota: number; liczba: number }>();
  e.forEach((t) => {
    const s = t.sprzedawca || "Nieznany";
    const c = shopMap.get(s) || { kwota: 0, liczba: 0 };
    shopMap.set(s, { kwota: c.kwota + t.kwota, liczba: c.liczba + 1 });
  });
  const wydatkiWgSklepów = Array.from(shopMap.entries())
    .map(([sklep, v]) => ({ sklep, kwota: v.kwota, liczba: v.liczba }))
    .sort((a, b) => b.kwota - a.kwota);

  const srcMap = new Map<string, { kwota: number; liczba: number }>();
  i.forEach((t) => {
    const key = t.sprzedawca || t.kategoria || "Nieznany";
    const c = srcMap.get(key) || { kwota: 0, liczba: 0 };
    srcMap.set(key, { kwota: c.kwota + t.kwota, liczba: c.liczba + 1 });
  });
  const przychodyWgZrodel = Array.from(srcMap.entries())
    .map(([nazwa, v]) => ({ nazwa, kwota: v.kwota, liczba: v.liczba }))
    .sort((a, b) => b.kwota - a.kwota);

  const transferyRodzinne = sum(confirmed.filter((t) => t.kategoria === "Transfer rodzinny"));
  const smartSaverOdłożone = sum(confirmed.filter(isSmartSaverOut));

  const monthMap = new Map<string, { wydatki: number; przychody: number }>();
  confirmed.forEach((t) => {
    const mk = t.data.slice(0, 7);
    const c = monthMap.get(mk) || { wydatki: 0, przychody: 0 };
    if (t.kierunek === "wydatek") c.wydatki += t.kwota;
    else c.przychody += t.kwota;
    monthMap.set(mk, c);
  });
  const wydatkiWChasie = Array.from(monthMap.entries())
    .map(([miesiąc, v]) => ({ miesiąc, wydatki: v.wydatki, przychody: v.przychody }))
    .sort((a, b) => a.miesiąc.localeCompare(b.miesiąc));

  const conMap = new Map<string, { kwota: number; liczba: number; kierunek: "in" | "out" }>();
  confirmed.forEach((t) => {
    const key = t.sprzedawca || t.kategoria || "Nieznany";
    const dir = t.kierunek === "przychód" ? "in" : "out";
    const c = conMap.get(key) || { kwota: 0, liczba: 0, kierunek: dir };
    c.kwota += t.kwota;
    c.liczba += 1;
    conMap.set(key, c);
  });
  const kontrahenci = Array.from(conMap.entries())
    .map(([nazwa, v]) => ({ nazwa, kwota: v.kwota, liczba: v.liczba, kierunek: v.kierunek }))
    .sort((a, b) => b.kwota - a.kwota);

  return {
    okres,
    wydatkiŁącznie,
    przychodyŁącznie,
    bilans,
    wydatkiWgKategorii,
    wydatkiWgSklepów,
    przychodyWgZrodel,
    transferyRodzinne,
    smartSaverOdłożone,
    wydatkiWChasie,
    kontrahenci,
  };
}
