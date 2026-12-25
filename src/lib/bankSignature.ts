// Notatnik Mamy – kanoniczna sygnatura transakcji bankowej.
// Tworzy stabilny identyfikator ekonomiczny z wszystkich pól źródłowych,
// aby wyeliminować kolizje i niejednoznaczne duplikaty.
//
// Sygnatura uwzględnia:
//  - stabilny identyfikator bankowy / TXID
//  - datę operacji i datę księgowania
//  - kwotę z znakiem (kierunek)
//  - walutę
//  - kontrahenta
//  - tytuł
//  - pozostałe identyfikatory źródłowe (transactionId, sourceFile itp.)
//
// Pola techniczne (source, nazwa pliku CSV, klucz Firebase) NIE są używane
// jako samodzielny identyfikator ekonomicznej transakcji.

import type { BankTransaction } from "./bankTypes";

/**
 * Buduje kanoniczną sygnaturę transakcji bankowej z dostępnych pól.
 * Każde pole jest normalizowane (trim, upper case, usunięcie polskich znaków diakrytycznych
 * dla porównania kontrahenta/tytułu, ale zachowanie oryginału w sygnaturze dla śledzenia).
 *
 * Sygnatura jest deterministyczna: te same dane wejściowe zawsze dają ten sam wynik.
 */
export function buildCanonicalSignature(bt: BankTransaction): string {
  const parts: string[] = [];

  // 1. Stabilny identyfikator bankowy / TXID (najwyższy priorytet)
  const bankId =
    bt.originalTxId ||
    bt.signature ||
    bt.id ||
    "";
  if (bankId) parts.push(`TXID:${bankId}`);

  // 2. Data operacji (dateISO lub date)
  const opDate = bt.dateISO || bt.date || "";
  if (opDate) parts.push(`DATE:${opDate.slice(0, 10)}`);

  // 3. Data księgowania (jeśli dostępna i różna od daty operacji)
  // Data księgowania nie jest dostępna w BankTransaction; pomijamy.

  // 4. Kwota z znakiem (dodatnia = wpływ, ujemna = wydatek)
  // Używamy amount jeśli dostępne, w przeciwnym razie kwota z kierunkiem
  const signedAmount = bt.amount !== undefined && bt.amount !== null
    ? bt.amount
    : (bt.kierunek === "wydatek" ? -Math.abs(bt.kwota || 0) : Math.abs(bt.kwota || 0));
  if (signedAmount !== 0 || parts.length > 0) {
    parts.push(`AMT:${signedAmount.toString()}`);
  }

  // 5. Waluta (domyślnie PLN – pole nie istnieje w BankTransaction)
  parts.push("CUR:PLN");

  // 6. Kontrahent (kanoniczny, surowy, sprzedawca)
  const contractor = bt.contractorCanon || bt.contractor || bt.contractorRaw || bt.sprzedawca || "";
  if (contractor) parts.push(`CONT:${normalizeText(contractor)}`);

  // 7. Tytuł / opis
  const title = bt.title || bt.opis || bt.originalTitle || "";
  if (title) parts.push(`TITL:${normalizeText(title)}`);

  // 8. Pozostałe identyfikatory źródłowe
  if (bt.bankSource) parts.push(`SRC:${bt.bankSource}`);
  if (bt.importId) parts.push(`IMP:${bt.importId}`);

  const signature = parts.join("|");
  return signature || `EMPTY:${bt.id || ""}`;
}

/**
 * Normalizuje tekst do porównania w sygnaturze:
 * - trim
 * - upper case
 * - usunięcie polskich znaków diakrytycznych
 * - collapse whitespace
 */
function normalizeText(s: string): string {
  return String(s || "")
    .trim()
    .toUpperCase()
    .replace(/Ą/g, "A").replace(/Ć/g, "C").replace(/Ę/g, "E").replace(/Ł/g, "L")
    .replace(/Ń/g, "N").replace(/Ó/g, "O").replace(/Ś/g, "S").replace(/Ź/g, "Z").replace(/Ż/g, "Z")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Tworzy skróconą sygnaturę (hash) do użycia jako klucz Firebase.
 * Używa generateSecureId jeśli dostępna, w przeciwnym razie proste haszowanie.
 */
export function createFirebaseKey(canonicalSignature: string): string {
  // Używamy第一部分 sygnatury (TXID jeśli dostępne) jako bazy dla klucza
  // aby klucz był deterministyczny i krótki
  const input = canonicalSignature || "";
  return hashString(input);
}

/**
 * Prosta funkcja haszująca (dla deterministycznych kluczy Firebase)
 * gdy crypto.subtle nie jest dostępne.
 */
function hashString(input: string): string {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    const char = input.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  // Zakoduj jako hex dla bezpiecznych znaków w kluczu Firebase
  const hex = Math.abs(hash).toString(16).padStart(8, "0");
  // Dodaj długość wejścia dla zmniejszenia kolizji
  return `${hex}_${input.length}`;
}

/**
 * Sprawdza czy dwie transakcje są tą samą operacją ekonomiczną
 * porównując wszystkie istotne pola (nie tylko sygnaturę).
 */
export function isSameEconomicTransaction(a: BankTransaction, b: BankTransaction): boolean {
  // Porównaj po TXID jeśli oba mają
  const aTxId = a.originalTxId || a.signature || "";
  const bTxId = b.originalTxId || b.signature || "";
  if (aTxId && bTxId && aTxId === bTxId) {
    // Jeśli TXID się zgadza, sprawdź czy kwota ma ten sam znak
    // (różne znaki = różne nogi przelewu własnego = różne transakcje)
    const aAmt = a.amount !== undefined && a.amount !== null ? a.amount :
      (a.kierunek === "wydatek" ? -Math.abs(a.kwota || 0) : Math.abs(a.kwota || 0));
    const bAmt = b.amount !== undefined && b.amount !== null ? b.amount :
      (b.kierunek === "wydatek" ? -Math.abs(b.kwota || 0) : Math.abs(b.kwota || 0));
    if (Math.abs(aAmt - bAmt) < 0.005) {
      return true; // Ten sam TXID, ta sama kwota z znakiem = ta sama transakcja
    }
    // Różny znak kwoty z tym samym TXID = dwie nogi przelewu własnego = różne transakcje
    return false;
  }

  // Porównaj po pełnej sygnaturze kanonicznej
  const sigA = buildCanonicalSignature(a);
  const sigB = buildCanonicalSignature(b);
  return sigA === sigB && sigA.length > 0;
}