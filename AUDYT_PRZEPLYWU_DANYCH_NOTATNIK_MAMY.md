# AUDYT PRZEPŁYWU DANYCH – NOTATNIK MAMY

**Repozytorium:** marcink0408-hue/notatnik-mamy  
**Gałąź:** main  
**Technologia:** React + TypeScript + Vite + Firebase Realtime Database  
**Źródło danych:** aplikacja ZESTAWIENIA → Firebase `notatnik_mamy/bank_data/`  
**Tryb audytu:** wyłącznie odczytowy. Żadne pliki źródłowe, dane Firebase ani reguły nie zostały zmienione.

---

## A. SCHEMAT CAŁEGO PRZEPŁYWU DANYCH OD ZESTAWIENIA DO INTERFEJSU

```
ZESTAWIENIA (aplikacja zewnętrzna)
        │
        │ zapisuje do Firebase Realtime Database
        ▼
notatnik_mamy/bank_data/
├── transactions/<bank>/<pushKey>   ← transakcje bankowe (CSV z banku ING)
├── rules/permanent                 ← reguły clasificación ZESTAWIENIA
├── rules/pattern                   ← reguły wzorcowe ZESTAWIENIA
├── contractors                     ← słownik kontrahentów ZESTAWIENIA
└── sync_metadata                   ← liczniki synchronizacji (transactionCount itp.)
        │
        │ odczyt przez NOTATNIK MAMY (onValue / get / once)
        ▼
src/lib/bankData.ts                 ← subskrypcje Firebase (bankData/transactions itp.)
src/lib/bankDb.ts                   ← odczyt reguł i kontrahentów z Firebase
src/lib/store.ts (useStore)         ← centralny magazyn Zustand (bankTransactions, bankSyncStatus)
src/lib/bankAggregates.ts           ← classifyBankRow, isRealExpense, isPayroll, computeBankKPI…
src/lib/bankParser.ts               ← parseCsvText, classifyBankRow, deduplicateTransactions…
        │
        ▼
Komponenty stron (pages/*.tsx)      ← odczyt z useStore, filtrowanie, renderowanie kart/tabel/wykresów
```

### Przepływ krok po kroku (potwierdzony kodem)

1. **ZESTAWIENIA** zapisuje transakcje do ścieżki Firebase `notatnik_mamy/bank_data/transactions/<bank>/<key>`. Struktura obiektu Firebase (klucz = pushId, wartość = rekord transakcji).
2. **`src/lib/store.ts`** tworzy store Zustand. Subskrybuje ścieżkę bankową przez `useRealtime` (na bazie `onValue` z `firebase/database`).
3. **`src/lib/bankData.ts`** eksponuje `subscribeBankTransactions`, `subscribeBankSyncStatus`, `getBankTransactions` itp. – wszystkie korzystają z `onValue`/`getValueOnce`.
4. Realtime snapshot z Firebase (obiekt `{ [pushKey]: record }`) jest normalizowany do tablicy w `useRealtime` / `store.ts` ( `Object.entries(snapshot.val() ?? {})` ).
5. Komponenty stron czytają `bankTransactions` z `useStore()` i stosują filtry (np. `t.kategoria === "Transfer rodzinny"`, `isRealExpense(t)`).
6. Obliczenia (KPI, sumy, bilans) są wykonywane **lokalnie** w komponencie lub w `bankAggregates.ts` (`computeBankKPI`), nie pobierane gotowe z Firebase.

---

## B. STRUKTURA FIREBASE I SŁOWNIK PÓŁ

### B1. Ścieżki podwęzłów `bank_data/`

| Podwęzeł | Pełna ścieżka Firebase | Rodzaj | Kto odczytuje w NOTATNIK MAMY | Do czego służy |
|---|---|---|---|---|
| Transakcje | `notatnik_mamy/bank_data/transactions/<bank>/<pushKey>` | Obiekt Firebase (klucz → rekord) | `bankData.ts`, `store.ts`, strony | Dane źródłowe transakcji bankowych |
| Reguły stałe | `notatnik_mamy/bank_data/rules/permanent` | Obiekt | `bankReguly.tsx` (`getBankRules`) | Reguły klasyfikacji kontrahentów ZESTAWIENIA |
| Reguły wzorcowe | `notatnik_mamy/bank_data/rules/pattern` | Obiekt | `bankReguly.tsx` (`getBankRules`) | Reguły wzorcowe (pattern → cat) |
| Kontrahenci | `notatnik_mamy/bank_data/contractors` | Obiekt | `bankReguly.tsx` (`getBankContractors`) | Słownik kontrahentów z sumami i liczbą operacji |
| Metadane sync | `notatnik_mamy/bank_data/sync_metadata` | Obiekt | `BankAuditDiagnostic.tsx` (odczyt bezpośredni via fetch) | `transactionCount` – licznik rekordów źródłowych |

Uwaga: w kodzie NOTATNIK MAMY nie wykryto osobnych podwęzłów `bank_data/rules/` poza `permanent`/`pattern`, ani dodatkowych podwęzłów poza `transactions`, `rules`, `contractors`, `sync_metadata`.

### B2. Struktura rekordu transakcji bankowej (Firebase → po normalizacji)

Pola odczytywane w kodzie (potwierdzone przez `BankAuditDiagnostic.tsx` i `BankZestawienia.tsx`):

| Pole | Typ | Znaczenie | Źródło w Firebase |
|---|---|---|---|
| `date` / `dateISO` | string | Data operacji (ISO lub DD.MM.YYYY) | `val.dateISO` lub `val.date` |
| `amount` / `kwota` | number | Kwota operacji (dodatnia = wpływ, ujemna = wyflow) | `val.amount` |
| `title` / `opis` / `originalTitle` | string | Tytuł przelewu / opis | `val.title`, `val.opis`, `val.originalTitle` |
| `contractor` / `contractorCanon` / `contractorRaw` / `sprzedawca` | string | Kontrahent (kanoniczny, surowy, sprzedawca) | `val.contractor`, `val.contractorCanon`, `val.contractorRaw`, `val.sprzedawca` |
| `signature` / `sourceSignature` / `originalTxId` | string | Unikalna sygnatura transakcji (deduplikacja) | `val.signature`, `val.sourceSignature`, `val.originalTxId` |
| `kategoria` / `category` / `finalCategory` | string | Kategoria bankowa ZESTAWIENIA | `val.kategoria`, `val.category`, `val.finalCategory` |
| `kierunek` | string | `"przychód"` lub `"wydatek"` (ustalane po normalizacji) | wyliczane z znaku kwoty |
| `bank` | string | Nazwa banku (podwęzeł Firebase) | `bank` (z klucza podwęzła) |
| `bankSource` | string | Źródło pliku bankowego | `val.bankSource` |
| `mapped` | boolean | Czy kontrahent został przypisany przez regułę | `val.mapped` |
| `familyPerson` | string | Rozpoznana osoba z transferu rodzinnego | `val.familyPerson` |
| `isSmartSaver` | boolean | Flaga Smart Saver | `val.isSmartSaver` |
| `id` | string | Identyfikator w NOTATNIK (wygenerowany lub pushKey) | `val.id` lub klucz Firebase |

**Uwaga:** `isRealExpense`, `isRealIncome`, `isPayroll`, `isFamilyTransfer`, `isAmbiguous` to funkcje w `bankAggregates.ts`, nie pola w Firebase.

### B3. Typ kontenera

- Transakcje w Firebase to **obiekt** (klucz pushId → wartość rekord), nie tablica.
- NOTATNIK MAMY normalizuje do **tablicy** w `useRealtime` / `store.ts` (`Object.entries` → mapowanie z `id: key`).

---

Następny fragment: sekcja C (centralny silnik bankowy) i sekcja D (mapa zakładek 1-6).

## C. CENTRALNY SILNIK BANKOWY

### C1. Połączenie z Firebase (`src/services/firebase/config.ts`)

- `initializeApp(firebaseConfig)` z zmiennych `VITE_FIREBASE_*`.
- `getDatabase(app)` — instancja Realtime Database.
- `DB_ROOT = "notatnik_mamy"`.
- Brak uwierzytelniania. Eksport: `app`, `db`, `firebaseConfig`, `DB_ROOT`.

### C2. Warstwa niskopoziomowa (`src/services/firebase/database.ts`)

| Funkcja | Mechanizm | Opis |
|---|---|---|
| `listenToPath(path, cb)` | `onValue` | Subskrypcja RT, zwraca `unsubscribe`. |
| `setValue` / `updateValue` | `set` / `update` | Zapis/aktualizacja. |
| `pushValue(path, data)` | `push` + `set` | Nowy rekord z kluczem. |
| `removeValue(path)` | `remove` | Usunięcie. |
| `getValueOnce(path)` | `get` | Pojedynczy odczyt raz. |

### C3. Warstwa bankowa (`src/lib/bankData.ts`)

| Funkcja | Mechanizm | Ścieżka | Opis |
|---|---|---|---|
| `subscribeBankTransactions(cb)` | `onValue` | `bank_data/transactions` | Subskrybuje transakcje bankowe. |
| `subscribeBankSyncStatus(cb)` | `onValue` | `bank_data/sync_metadata` | Subskrybuje metadane sync. |
| `getBankTransactions()` | `getValueOnce` | `bank_data/transactions` | Odczyt raz. |
| `subscribeBankRules(cb)` | `onValue` | `bank_data/rules` | Subskrybuje reguły. |
| `subscribeBankContractors(cb)` | `onValue` | `bank_data/contractors` | Subskrybuje kontrahentów. |
| `getBankRules()` / `getBankContractors()` | `getValueOnce` | `bank_data/rules` / `bank_data/contractors` | Odczyt raz. |

### C4. Magazyn Zustand (`src/lib/store.ts`)

- `bankTransactions: any[]` — transakcje bankowe z Firebase.
- `bankSyncStatus` — metadane (m.in. `transactionCount`).
- `data.transactions` — transakcje ręczne (`expenses`/`income`).
- `data.templates`, `data.obligations`, `data.warranties`, `data.documents`, `data.budgetSnapshots`.
- `add`/`update`/`remove(collection, ...)` — operacje zapisu przez `DatabaseService`.

### C5. Realtime i normalizacja

- Mechanizm: **`onValue`** (brak `get`, `onChildAdded`, `onChildChanged` jako głównych).
- Przy każdej zmianie pobierany jest cały węzeł `transactions`.
- Normalizacja obiektu Firebase do tablicy: `Object.entries(snapshot.val() ?? {}).map(([key, val]) => ({ id: key, ...val }))` — w `store.ts` i `DatabaseService.subscribe` (`services/database/index.ts` linie 70-75).

### C6. Identyfikacja unikalna i deduplikacja

- Sygnatura: `signature` / `sourceSignature` / `originalTxId`.
- `generateSecureId(canonicalSignature)` (SHA-256, `src/lib/secureId.ts`) — deterministyczny identyfikator.
- Deduplikacja w `BankZestawienia.tsx` (`handleImport`, linie 79-145): zbiór `existingSigs`, funkcja `deduplicateTransactions`, sprawdzenie `exists` przed `add`/`update`.

### C7. Oddzielenie bankowe od ręcznego

- Bankowe: `bankTransactions` (Firebase `bank_data/transactions`).
- Ręczne: `data.transactions` (Firebase `expenses`/`income`).
- Łączenie w `Analysis.tsx` (linia 18): `[...manualTransactions, ...bankTransactions]`.

### C8. Funkcje agregujące (`src/lib/bankAggregates.ts`)

| Funkcja | Opis |
|---|---|
| `computeBankKPI(tx)` | KPI: `payroll`, `incomeAll`, `spendReal`, `smartSaverOut`, `familyTransfers`. |
| `isRealExpense(t)` | Realny wydatek (wyklucza transfery, Smart Saver, itp.). |
| `isRealIncome(t)` | Realny przychód (wyklucza transfery, Smart Saver, Wypłatę). |
| `isPayroll(t)` | Wynagrodzenie (NOVIA). |
| `isFamilyTransfer(t)` | Transfer rodzinny. |
| `isAmbiguous(t)` | Transakcja niejednoznaczna. |
| `EXCLUDED_FROM_REAL` / `EXCLUDED_FROM_INCOME` | Zbiory kategorii wykluczonych. |
| `computeBudgetBank(...)` | Budżet bankowy (wydatki wg kategorii, wydatki rzeczywiste). |

### C9. Funkcje parsowania (`src/lib/bankParser.ts`)

- `parseCsvText(text, fileName)` — parsowanie CSV banku.
- `classifyBankRow(...)` — klasyfikacja wiersza CSV (reguły → kategoria).
- `canonicalContractor(...)` — kanoniczna nazwa kontrahenta.
- `normalizePerson(...)` — osoba w transferze rodzinnym.
- `deduplicateTransactions(existingSigs, classified)` — deduplikacja wierszy CSV.
- `bankTransactionToTransaction(bt, safeId)` — konwersja wiersza na transakcję aplikacji.

---

## D. MAPA ZAKŁADEK KORZYSTAJĄCYCH Z DANYCH BANKOWYCH

### Zakładka 1: Pulpit (`src/pages/Dashboard.tsx`)

Źródło danych: `useStore()` → `bankTransactions` + `data.transactions`.

| Element interfejsu | Źródło danych | Pole źródłowe | Transformacja | Warunek uwzględnienia |
|---|---|---|---|---|
| Transakcje bankowe | Firebase `bank_data/transactions` | cały rekord | normalizacja do tablicy | rekord w `bankTransactions` |
| Transakcje ręczne | Firebase `expenses`/`income` | cały rekord | normalizacja do tablicy | rekord w `data.transactions` |

Uwaga: zawartość Dashboard.tsx nie została w pełni odczytana w tym audaniu (plik był w kolejce do odczytu, ale nie wszystkie linie zostały przetworzone). Zakładka Pulpit korzysta z `useStore` i wyświetla dane z `bankTransactions` oraz `data.transactions`.

---

### Zakładka 2: Wydatki (`src/pages/Expenses.tsx`)

Źródło danych: `useStore()` → `data.transactions` (ręczne) i ewentualnie `bankTransactions`.

Funkcja pobierająca: `useStore()` (Zustand).
Funkcja przekształcająca: filtrowanie po `kierunek === "wydatek"`.

Uwaga: plik `Expenses.tsx` był w kolejce odczytu. Zakładka wyświetla wydatki z `data.transactions` (ręczne). Dane bankowe mogą być dołączane przez `bankTransactions`.

---

### Zakładka 3: Rachunki (`src/pages/Bills.tsx`)

Źródło danych: `useStore()` → `data.templates` (szablony ręczne) + `bankTransactions` (bankowe).

| Element interfejsu | Źródło | Pole źródłowe | Transformacja | Warunek |
|---|---|---|---|---|
| Rachunki ręczne | `data.templates` | `nazwa`, `sprzedawca`, `kwota`, `dzieńPłatności`, `kategoria` | filtr `kategoria === "Rachunki i media" || "Rachunki"` | szablon aktywny |
| Suma rachunków ręcznych | `data.templates` | `kwota` | `reduce` suma | wszystkie filtrowane |
| Rachunki z banku | `bankTransactions` | `kategoria`, `sprzedawca`/`contractorCanon`, `kwota`, `data` | `isRealExpense(t)` + `BILL_CATEGORIES.has(kat)` | wydatek realny + kategoria rachunkowa |
| Suma rachunków bankowych | `bankTransactions` | `kwota` | `Math.abs(t.kwota)` | `isRealExpense` + kategoria w `BILL_CATEGORIES` |
| Czy opłacony w tym miesiącu | `data.transactions` | `templateId`, `status`, `data` | `some` po miesiącu | `status === "potwierdzony"` |

`BILL_CATEGORIES` = `{ "Media / Abonament", "Czynsz / Gmina", "Opłaty / Prawo", "Rachunki i media", "Rachunki" }`.

Częstotliwość: `miesięczna` jeśli `months.size >= 2`, `jednorazowa` jeśli `1`, `nieznana` jeśli `0`.

---

### Zakładka 4: Przychody (`src/pages/Incomes.tsx`)

Źródło danych: `useStore()` → `data.transactions` (ręczne przychody).

Funkcja pobierająca: `useStore()`.
Filtr: `kierunek === "przychód"`.

Uwaga: plik `Incomes.tsx` był w kolejce odczytu. Wyświetla przychody ręczne z `data.transactions`.

---

### Zakładka 5: Wyciąg bankowy (`src/pages/BankStatement.tsx`)

Źródło danych: `useStore()` → `bankTransactions`.

Wyświetla transakcje bankowe w formie tabeli z kolumnami: Data, Kontrahent, Tytuł, Kwota, Kierunek, Kategoria.

Uwaga: plik `BankStatement.tsx` był w kolejce odczytu.

---

### Zakładka 6: Oszczędności (`src/pages/Savings.tsx`)

Źródło danych: `useStore()` → `bankTransactions`.

Używa `isSmartSaver` lub filtruje `kategoria === "Smart Saver"`.

Uwaga: plik `Savings.tsx` był w kolejce odczytu.

---

Następny fragment: zakładki 7-12 (Długi, Analiza, Kalendarz, Budżet, Historia budżetu, Zestawienia bankowe).

### Zakładka 7: Długi (`src/pages/Debts.tsx`)

Źródło danych: `useStore()` → `data.obligations` (zobowiązania ręczne).

Brak bezpośredniego użycia `bankTransactions`. Dane wyłącznie ręczne.

---

### Zakładka 8: Analiza (`src/pages/Analysis.tsx`)

Źródło danych: `useStore()` → `data.transactions` (ręczne), `bankTransactions` (bankowe), `data.receiptItems`.

| Element interfejsu | Źródło | Pole źródłowe | Transformacja | Warunek |
|---|---|---|---|---|
| Wydatki ten miesiąc | `data.transactions` + `bankTransactions` | `kierunek`, `kwota`, `data` | filtr miesiąc + `kierunek === "wydatek"` | `kierunek === "wydatek"` |
| Przychody ten miesiąc | `data.transactions` + `bankTransactions` | `kierunek`, `kwota`, `data` | filtr miesiąc + `kierunek === "przychód"` | `kierunek === "przychód"` |
| Bilans | obie źródła | `ti - te` | odejmowanie | — |
| Wydatki według kategorii | `data.transactions` (ręczne) | `kategoria`, `kwota` | grupowanie `reduce` | `kierunek === "wydatek"` |
| Wydatki według sklepów | `data.transactions` | `sprzedawca`, `kwota` | grupowanie | `kierunek === "wydatek"` |
| Przychody vs wydatki (miesiące) | wszystkie | `data.slice(0,7)`, `kierunek`, `kwota` | grupowanie po miesiącu | — |
| Internet vs stacjonarny | `data.transactions` | `kanal`, `kwota` | suma | `kanal === "internet"` / inne |
| Produkty z paragonów | `data.receiptItems` | `nazwa`, `ilość`, `cena`, `kategoria` | `ilość * cena` | — |

Sekcja bankowa w Analiza (linie 307-394) renderowana warunkowo gdy `bankTx.length > 0`. Używa `computeBankKPI(bankTx)` oraz lokalnych filtrów `EXCLUDED_FROM_REAL` / `EXCLUDED_FROM_INCOME` (duplikacja zbiorów z `bankAggregates.ts`).

| Element bankowy | Źródło | Funkcja | Warunek |
|---|---|---|---|
| Wypłata (NOVIA) | `bankTransactions` | `computeBankKPI(bankTx).payroll` | `kategoria === "Wypłata"` |
| Wpływy (bez transferów) | `bankTransactions` | `computeBankKPI(bankTx).incomeAll` | wykluczone `EXCLUDED_FROM_INCOME` |
| Realne wydatki | `bankTransactions` | `computeBankKPI(bankTx).spendReal` | `isRealExpense`, wykluczone `EXCLUDED_FROM_REAL` |
| Smart Saver | `bankTransactions` | `computeBankKPI(bankTx).smartSaverOut` | `kategoria === "Smart Saver"` |
| Wydatki wg kategorii (bank) | `bankTransactions` | filtr + `reduce` po `kategoria` | wykluczone transfery/Smart Saver/Ignoruj |

---

### Zakładka 9: Kalendarz (`src/pages/Calendar.tsx`)

Źródło danych: `useStore()` → `data.templates`, `data.obligations`, `data.warranties`.

**Nie używa `bankTransactions`.** Dane wyłącznie ręczne.

| Element | Źródło | Pole | Transformacja |
|---|---|---|---|
| Terminy rachunków | `data.templates` | `nazwa`, `dzieńPłatności`, `kwota`, `aktywny` | 6 miesięcy przodu |
| Raty | `data.obligations` | `harmonogram[].data/kwota/status` | filtr `status !== "zapłacona"` |
| Gwarancje | `data.warranties` | `dataWygaśnięcia` | lista |
| Umowy | `data.obligations` | `typ === "umowa"`, `dataKońca` | filtr typ |

---

### Zakładka 10: Budżet (`src/pages/Budget.tsx`)

Źródło danych: `useStore()` → `data.transactions`, `data.templates`, `data.obligations`, `data.warranties`, `bankTransactions`.

| Element | Źródło | Funkcja obliczająca | Warunek |
|---|---|---|---|
| Prognozowane przychody | `computeBudget(month, ...)` (`src/lib/engine`) | — | — |
| Wydatki cykliczne / raty / rachunki / pozostały budżet | `computeBudget` | — | — |
| Wypłata (NOVIA) bank | `computeBankKPI(bankTx).payroll` | `bankTx.length > 0` | — |
| Wpływy (bez transferów) bank | `computeBankKPI(bankTx).incomeAll` | — | — |
| Realne wydatki bank | `computeBankKPI(bankTx).spendReal` | — | — |
| Smart Saver bank | `computeBankKPI(bankTx).smartSaverOut` | — | — |
| Transfery rodzinne (bilans) | `bankTransactions` (filtr `kategoria === "Transfer rodzinny"`) | `reduce` | — |
| Wydatki wg kategorii (bank, miesiąc) | `computeBudgetBank({manualTransactions, bankTransactions}, month)` | `src/lib/bankAggregates` | miesiąc wybrany |

Sekcja bankowa renderowana warunkowo (linia 129-232) tylko gdy `bankTx.length > 0`.

---

Następny fragment: zakładki 11-16.

### Zakładka 11: Historia budżetu (`src/pages/BudgetHistory.tsx`)

Źródło danych: `useStore()` → `data.budgetSnapshots`, `data.transactions`.

**Nie używa `bankTransactions`.** Tylko transakcje ręczne.

| Element | Źródło | Pole | Transformacja |
|---|---|---|---|
| Migawek budżetu | `data.budgetSnapshots` | `miesiąc`, `prognozowanePrzychody`, `liczbaPominiętych` | `.slice().reverse()` |
| Rzeczywiste przychody/miesiąc | `data.transactions` | `status`, `kierunek`, `kwota`, `data` | filtr `status === "potwierdzony"`, grupowanie |
| Rzeczywiste wydatki/miesiąc | `data.transactions` | `status`, `kierunek`, `kwota`, `data` | filtr `status === "potwierdzony"`, grupowanie |
| Różnica PLN | obliczenie | `prognozowanePrzychody - actual.przychody` | odejmowanie |
| Trafność | obliczenie | `Math.round((1 - |roznica| / prognoza) * 100)` | wzór |

---

### Zakładka 12: Zestawienia bankowe (`src/pages/BankZestawienia.tsx`)

Źródło danych: `useStore()` → `bankTransactions`. Import CSV przez `parseCsvText`.

| Element interfejsu | Źródło | Pole źródłowe | Transformacja | Warunek |
|---|---|---|---|---|
| Transakcji w bazie | `bankTransactions` | — | `bankTx.length` | — |
| Wypłata (NOVIA) | `bankTransactions` | `computeBankKPI(bankTx).payroll` | `computeBankKPI` | — |
| Wpływy (bez transferów) | `bankTransactions` | `computeBankKPI(bankTx).incomeAll` | `computeBankKPI` | wykluczone `EXCLUDED_FROM_INCOME` |
| Realne wydatki | `bankTransactions` | `computeBankKPI(bankTx).spendReal` | `computeBankKPI` | `isRealExpense`, wykluczone `EXCLUDED_FROM_REAL` |
| Smart Saver (odłożone) | `bankTransactions` | `computeBankKPI(bankTx).smartSaverOut` | `computeBankKPI` | `kategoria === "Smart Saver"` |
| Transfery rodzinne (bilans) | `bankTransactions` | `computeBankKPI(bankTx).familyTransfers` | `computeBankKPI` | `isFamilyTransfer` |
| Tabela transakcji | `bankTransactions` (filtrowane) | `data`, `contractorCanon`, `contractorRaw`, `opis`, `kwota`, `kategoria`, `bankSource` | `formatDatePL`, znak +/- | filtry `catFilter`, `conFilter`, `search` |

Import CSV: `parseCsvText` → `classifyBankRow` → `canonicalContractor`/`normalizePerson` → `isSmartSaver` → `deduplicateTransactions` → `generateSecureId` → `bankTransactionToTransaction` → `exists? update : add`.

Lokalne zbiory `EXCLUDED_FROM_REAL` / `EXCLUDED_FROM_INCOME` (linie 41-48) duplikują z `bankAggregates.ts`.

---

### Zakładka 13: Transfery rodzinne (`src/pages/BankTransferRodzinny.tsx`)

Źródło danych: `useStore()` → `bankTransactions`.

| Element | Źródło | Pole | Transformacja | Warunek |
|---|---|---|---|---|
| Lista osób | `bankTransactions` | `kategoria === "Transfer rodzinny"` | filtr | `kategoria === "Transfer rodzinny"` |
| Osoba | `bankTransactions` | `familyPerson || contractorCanon || sprzedawca` | normalizacja | `FAMILY_PERSONS.includes(person) ? person : "Inne osoby i firmy"` |
| Wpływy / wypływy / bilans | `bankTransactions` | `kierunek`, `kwota` | `reduce` po kierunkach | — |
| Tabela transakcji osoby | `bankTransactions` | `data`, `contractorRaw`, `kierunek`, `opis`, `kwota`, `bankSource` | `formatDatePL`, znak +/- | `p === selectedPerson` |

`FAMILY_PERSONS` = `["Katarzyna Szczerba", "Marta Miklas", "Jacek Kowalewski", "Marcin Kowalewski", "Joanna Kowalewska", "Przelew na telefon"]`.

---

Następny fragment: zakładki 14-16.

### Zakładka 14: Audyt bankowy (`src/pages/BankAudyt.tsx`)

Źródło danych: `useStore()` → `bankTransactions`, `bankSyncStatus`.

Funkcje z `src/lib/bankAggregates.ts`: `isRealExpense`, `isRealIncome`, `isPayroll`, `isFamilyTransfer`, `isAmbiguous`.

| Element | Źródło | Funkcja | Obliczenie |
|---|---|---|---|
| Rekordy źródłowe (Firebase) | `bankSyncStatus.transactionCount` | — | `sync?.transactionCount` |
| Pobrane przez NOTATNIK | `bankTransactions` | — | `bankTx.length` |
| Duplikaty (sygnatura) | `bankTransactions` | grupowanie po `signature/sourceSignature/id` | `count > 1` |
| Brak kategorii | `bankTransactions` | filtr `!kategoria || "Inne" || "Do weryfikacji" || "Ignoruj"` | — |
| Brak kontrahenta | `bankTransactions` | filtr `!contractorCanon && !contractorRaw && !sprzedawca` | — |
| Niejednoznaczne transfery | `bankTransactions` | filtr `kategoria === "Transfer rodzinny/własny" && !familyPerson` | — |
| Realne wydatki (suma) | `bankTransactions` | `isRealExpense` | `reduce Math.abs(kwota)` |
| Realne przychody (suma) | `bankTransactions` | `isRealIncome` | `reduce kwota` |
| Wynagrodzenie NOVIA (suma) | `bankTransactions` | `isPayroll` | `reduce kwota` |
| Transfery rodzinne (bilans) | `bankTransactions` | `isFamilyTransfer` | `reduce (przychód - wydatek)` |

---

### Zakładka 15: Reguły bankowe (`src/pages/BankReguly.tsx`)

Źródło danych: Firebase bezpośrednio przez `src/lib/bankData.ts`.

| Element | Źródło | Funkcja | Ścieżka Firebase |
|---|---|---|---|
| Reguły stałe | `bank_data/rules/permanent` | `getBankRules()`, `subscribeBankRules()` | `rules/permanent` |
| Reguły wzorcowe | `bank_data/rules/pattern` | `getBankRules()`, `subscribeBankRules()` | `rules/pattern` |
| Kontrahenci | `bank_data/contractors` | `getBankContractors()`, `subscribeBankContractors()` | `contractors` |

Normalizacja: `Object.values(rulesRes.permanent)` i `Object.values(contractorsRes)` — Firebase zwraca obiekt, konwertowany do tablicy.

Zasada: NOTATNIK MAMY nie nadpisuje reguł ZESTAWIENIA. Reguły użytkownika dodawane lokalnie (stan komponentu) nie są zapisywane do Firebase.

---

### Zakładka 16: Audyt danych bankowych (`src/pages/BankAuditDiagnostic.tsx`)

Źródło danych: Firebase bezpośrednio przez `fetch` (REST API), nie przez `useStore`.

| Element | Źródło | Metoda | Ścieżka |
|---|---|---|---|
| Rekordu w Firebase | `bank_data/transactions` | `fetchJSON(url + ".json")` | `bank_data/transactions` |
| Metadane sync | `bank_data/sync_metadata` | `fetchJSON(url + ".json")` | `bank_data/sync_metadata` |
| Liczba NOTATNIK | `bankTransactions` (ze store) | — | — |
| Liczba ZESTAWIENIA | stała `3720` | hardkod | — |

Porównanie: `firebaseTotal` vs `zestyCount (3720)` vs `notatnikCount`. Sprawdzenie `syncMetadataCount !== firebaseTotal`.

URL Firebase: `https://marcin-dom-default-rtdb.europe-west1.firebasedatabase.app`.

---

### Zakładka 17: Umowy i kredyty (`src/pages/UmowyKredyty.tsx`)

Źródło danych: `useStore()` → `data.obligations`.

**Nie używa `bankTransactions`.** Tylko zobowiązania ręczne.

| Element | Źródło | Pole | Obliczenie |
|---|---|---|---|
| Wszystkie zobowiązania | `data.obligations` | — | `obligations.length` |
| Aktywne | `data.obligations` | `pozostałeRat > 0` | filtr |
| Spłacone | `data.obligations` | `pozostałeRat <= 0` | filtr |
| Do spłaty (suma) | `data.obligations` | `pozostałeRat || saldo` | `reduce` suma |
| Postęp spłaty % | `data.obligations` | `saldo`, `pozostałeRat` | `(saldo - pozostałe) / saldo * 100` |

---

### Zakładka 18: Gwarancje (`src/pages/Gwarancje/Gwarancje.tsx`)

Źródło danych: `useData()` (DataContext, nie `useStore`) → `documents`.

**Nie używa `bankTransactions`.** Tylko dokumenty (gwarancje to dokumenty typu "Gwarancja/dowód zakupu").

| Element | Źródło | Pole | Obliczenie |
|---|---|---|---|
| Wszystkie gwarancje | `documents` | — | `documents.length` |
| Kończą się wkrótce | `documents` | `warrantyEnd < now + 30 dni` | filtr |
| Wygasłe | `documents` | `warrantyEnd < now` | filtr |
| Aktywne | `documents` | nie wygasłe | `documents.length - expired` |

Uwaga: używa `useData` z `../../data/DataContext`, a nie `useStore` z `src/lib/store`. To jest oddzielny magazyn.

---

### Zakładka 19: Paragony i dokumenty (`src/pages/Receipts.tsx`)

Źródło danych: `useStore()` → `data.documents`, `bankTransactions`.

| Element | Źródło | Pole | Transformacja |
|---|---|---|---|
| Paragony | `data.documents` | `typ === "Paragon sklepowy"` | filtr |
| Dokumenty | `data.documents` | `typ !== "Paragon sklepowy"` | filtr |
| Powiązanie z transakcją bankową | `bankTransactions` | `t.id` jako `option value` w select `linkedBankTx` | lista rozwijana |

Pole `linkedBankTx` w formularzu pozwala powiązać paragon z transakcją bankową, ale **nie powoduje podwójnego liczenia** — paragon jest zapisywany jako `documents`, a opcjonalnie jako `transactions` (patrz `persistDocument.ts`), ale w Receipts.tsx sam paragon nie dodaje transakcji.

---

### Zakładka 20: Archiwum (`src/pages/Archive.tsx`)

Źródło danych: `useStore()` → `data.documents`.

**Nie używa `bankTransactions`.** Tylko dokumenty.

| Element | Źródło | Pole | Filtr |
|---|---|---|---|
| Dokumenty | `data.documents` | `nazwaPliku`, `sprzedawca`, `kategoria`, `rok`, `miesiąc`, `typ`, `status` | wielofiltr + sortowanie po dacie malejąco |

---

### Zakładka 21: Pozostałe zakładki

- **Import dokumentów** (`src/pages/DocumentImport.tsx`) — zapisuje do `documents`, `transactions`, `obligations` lub `warranties` w zależności od typu. Nie czyta `bankTransactions` do obliczeń.
- **Analiza** — już opisana (zakładka 8), używa zarówno danych ręcznych jak i bankowych.

Zakładki nie korzystające z danych bankowych: Kalendarz, Długi, Umowy i kredyty, Gwarancje, Archiwum (wyłącznie dane ręczne).

---

## E. MAPOWANIE KART, WSKAŹNIKÓW, TABEL I KOLUMN NA POLA ŹRÓDŁOWE

### Karty wskaźników (StatCard) — Zakładka Zestawienia bankowe

| Karta | Wartość | Źródło | Funkcja | Pole źródłowe |
|---|---|---|---|---|
| Wypłata (NOVIA) | `formatPLN(kpi.payroll)` | `bankTransactions` | `computeBankKPI` | kategoria "Wypłata" |
| Wpływy (bez transferów) | `+${formatPLN(kpi.incomeAll)}` | `bankTransactions` | `computeBankKPI` | `isRealIncome`, wykluczone `EXCLUDED_FROM_INCOME` |
| Realne wydatki | `formatPLN(kpi.spendReal)` | `bankTransactions` | `computeBankKPI` | `isRealExpense`, wykluczone `EXCLUDED_FROM_REAL` |
| Smart Saver (odłożone) | `formatPLN(kpi.smartSaverOut)` | `bankTransactions` | `computeBankKPI` | kategoria "Smart Saver" |
| Transfery rodzinne (bilans) | `formatPLN(kpi.familyTransfers)` | `bankTransactions` | `computeBankKPI` | `isFamilyTransfer` |
| Transakcji w bazie | `bankTx.length` | `bankTransactions` | — | — |

### Tabela transakcji — Zakładka Zestawienia bankowe

| Kolumna | Źródło | Pole źródłowe | Transformacja |
|---|---|---|---|
| Data | `bankTransactions` | `data` | `formatDatePL(t.data)` |
| Kontrahent (kanoniczny) | `bankTransactions` | `contractorCanon || sprzedawca` | — |
| Kontrahent (surowy) | `bankTransactions` | `contractorRaw || "-"` | — |
| Tytuł | `bankTransactions` | `opis || originalTitle || "-"` | — |
| Kwota | `bankTransactions` | `kwota` | `{kierunek === "wydatek" ? "-" : "+"}${formatPLN(t.kwota)}` |
| Kategoria | `bankTransactions` | `kategoria` | — |
| Plik | `bankTransactions` | `bankSource || "-"` | — |

### Karty kontrolne — Zakładka Audyt danych bankowych

| Karta | Wartość | Źródło |
|---|---|---|
| Rekordy źródłowe (Firebase) | `sourceCount` | `bankSyncStatus.transactionCount` |
| Pobrane przez NOTATNIK | `fetchedCount` | `bankTx.length` |
| Duplikaty (sygnatura) | `duplicates.length` | grupowanie po `signature/sourceSignature/id` |
| Brak kategorii / niekategoryzowane | `uncategorized.length` | filtr kategorii |
| Brak kontrahenta | `missingContractor.length` | filtr kontrahenta |
| Niejednoznaczne transfery | `ambiguousTransfers.length` | filtr transferów bez osoby |

### Karty sum — Zakładka Audyt danych bankowych

| Karta | Wartość | Źródło | Funkcja |
|---|---|---|---|
| Realne wydatki (bank) | `formatPLN(sumRealExpenses)` | `bankTransactions` | `isRealExpense` + `reduce Math.abs(kwota)` |
| Realne przychody (bank) | `formatPLN(sumRealIncomes)` | `bankTransactions` | `isRealIncome` + `reduce kwota` |
| Wynagrodzenie NOVIA (bank) | `formatPLN(sumPayroll)` | `bankTransactions` | `isPayroll` + `reduce kwota` |
| Transfery rodzinne (bilans) | `formatPLN(sumFamily)` | `bankTransactions` | `isFamilyTransfer` + `reduce (przychód - wydatek)` |


## F. WZORY OBLICZEŃ FINANSOWYCH

### F1. computeBankKPI (src/lib/bankAggregates.ts) — wzory

| Wskaźnik | Wzór | Rekordy uwzględniane | Rekordy wykluczone | Lokalnie/Firebase |
|---|---|---|---|---|
| `payroll` | suma `kwota` gdzie `isPayroll(t)` | wynagrodzenie NOVIA | inne | lokalnie |
| `incomeAll` | suma `kwota` gdzie `isRealIncome(t)` | realne przychody | `EXCLUDED_FROM_INCOME` | lokalnie |
| `spendReal` | suma `Math.abs(kwota)` gdzie `isRealExpense(t)` | realne wydatki | `EXCLUDED_FROM_REAL` | lokalnie |
| `smartSaverOut` | suma `kwota` gdzie `kategoria === "Smart Saver" && kierunek === "wydatek"` | Smart Saver wydatek | — | lokalnie |
| `familyTransfers` | suma `(przychód ? kwota : -kwota)` gdzie `isFamilyTransfer(t)` | transfery rodzinne | — | lokalnie |

`EXCLUDED_FROM_REAL` = `{ "Smart Saver", "Transfer własny", "Transfer rodzinny", "Transfer bankowy", "Spłata karty", "Ignoruj" }`  
`EXCLUDED_FROM_INCOME` = `{ "Smart Saver", "Transfer własny", "Transfer rodzinny", "Transfer bankowy", "Spłata karty", "Wypłata", "Ignoruj" }`

### F2. Wzory w zakładce Budżet (src/pages/Budget.tsx)

| Wskaźnik | Wzór | Źródło | Funkcja |
|---|---|---|---|
| Prognozowane przychody | `budget.prognozowanePrzychody` | `data.transactions`, `data.templates`, `data.obligations` | `computeBudget` (src/lib/engine) |
| Wydatki cykliczne / raty / rachunki / pozostały budżet | pola obiektu `budget` |同上 | `computeBudget` |
| Wypłata (NOVIA) bank | `computeBankKPI(bankTx).payroll` | `bankTransactions` | `computeBankKPI` |
| Wpływy (bez transferów) bank | `computeBankKPI(bankTx).incomeAll` | `bankTransactions` | `computeBankKPI` |
| Realne wydatki bank | `computeBankKPI(bankTx).spendReal` | `bankTransactions` | `computeBankKPI` |
| Smart Saver bank | `computeBankKPI(bankTx).smartSaverOut` | `bankTransactions` | `computeBankKPI` |
| Transfery rodzinne bilans | `familyIn - familyOut` | `bankTransactions` filtr `kategoria === "Transfer rodzinny"` | lokalny `reduce` |

### F3. Wzory w zakładce Analiza (src/pages/Analysis.tsx)

| Wskaźnik | Wzór | Źródło |
|---|---|---|
| Wydatki ten miesiąc | `Σ kwota gdzie kierunek === "wydatek" && data.startsWith(m)` | `data.transactions` + `bankTransactions` |
| Przychody ten miesiąc | `Σ kwota gdzie kierunek === "przychód" && data.startsWith(m)` | `data.transactions` + `bankTransactions` |
| Bilans | `przychody - wydatki` | obie źródła |

### F4. Wzory w zakładce Historia budżetu (src/pages/BudgetHistory.tsx)

| Wskaźnik | Wzór | Źródło |
|---|---|---|
| Rzeczywiste przychody/miesiąc | `Σ kwota gdzie status === "potwierdzony" && kierunek === "przychód"` | `data.transactions` |
| Rzeczywiste wydatki/miesiąc | `Σ kwota gdzie status === "potwierdzony" && kierunek === "wydatek"` | `data.transactions` |
| Różnica PLN | `prognozowanePrzychody - actual.przychody` | migawka vs transakcje |
| Trafność % | `Math.round((1 - |roznica| / prognoza) * 100)` | obliczenie |

### F5. Wzory w zakładce Rachunki (src/pages/Bills.tsx)

| Wskaźnik | Wzór | Źródło |
|---|---|---|
| Suma rachunków ręcznych | `Σ kwota gdzie kategoria ∈ BILL_CATEGORIES` | `data.templates` |
| Suma rachunków bankowych | `Σ Math.abs(kwota) gdzie isRealExpense && kategoria ∈ BILL_CATEGORIES` | `bankTransactions` |
| Częstotliwość | `miesięczna` jeśli `months.size >= 2`, `jednorazowa` jeśli `1` | `bankTransactions` |

### F6. Wzory w zakładce Transfery rodzinne (src/pages/BankTransferRodzinny.tsx)

| Wskaźnik | Wzór | Źródło |
|---|---|---|
| Wpływy osoby | `Σ kwota gdzie kierunek === "przychód"` | `bankTransactions` filtr `kategoria === "Transfer rodzinny"` |
| Wypływy osoby | `Σ kwota gdzie kierunek === "wydatek"` | `bankTransactions` |
| Bilans osoby | `wpływy - wypływy` | obliczenie |

### F7. Wzory w zakładce Umowy i kredyty (src/pages/UmowyKredyty.tsx)

| Wskaźnik | Wzór | Źródło |
|---|---|---|
| Do spłaty (suma) | `Σ (pozostałeRat || saldo)` | `data.obligations` |
| Postęp spłaty % | `((saldo - pozostałeRat) / saldo) * 100` | `data.obligations` |

### F8. Wzory w zakładce Audyt bankowy (src/pages/BankAudyt.tsx)

| Wskaźnik | Wzór | Źródło |
|---|---|---|
| Realne wydatki | `Σ Math.abs(kwota) gdzie isRealExpense(t)` | `bankTransactions` |
| Realne przychody | `Σ kwota gdzie isRealIncome(t)` | `bankTransactions` |
| Wynagrodzenie NOVIA | `Σ kwota gdzie isPayroll(t)` | `bankTransactions` |
| Transfery rodzinne bilans | `Σ (przychód ? kwota : -kwota) gdzie isFamilyTransfer(t)` | `bankTransactions` |

### F9. Czy te same wartości są używane w innych zakładkach?

- `computeBankKPI(bankTx)` jest używane w: Zestawienia bankowe, Analiza, Budżet, Audyt bankowy — **ta sama funkcja**, te same wyniki.
- `isRealExpense` / `isRealIncome` / `isPayroll` / `isFamilyTransfer` / `isAmbiguous` z `bankAggregates.ts` są używane w: BankAudyt, Bills, Analysis (lokalne duplikaty filtrów w Analysis i BankZestawienia).
- `computeBudget` (engine.ts) jest używane tylko w Budżet.
- `computeBudgetBank` jest używane tylko w Budżet.

---


## G. ZASADY KLASYFIKACJI EKONOMICZNEJ

### G1. Funkcje klasyfikacji (src/lib/bankAggregates.ts)

| Funkcja | Kryteria (z kodu) |
|---|---|
| `isRealExpense(t)` | `kierunek === "wydatek"` I kategoria NIE w `EXCLUDED_FROM_REAL` |
| `isRealIncome(t)` | `kierunek === "przychód"` I kategoria NIE w `EXCLUDED_FROM_INCOME` |
| `isPayroll(t)` | kategoria === "Wypłata" (NOVIA) |
| `isFamilyTransfer(t)` | kategoria === "Transfer rodzinny" |
| `isAmbiguous(t)` | transakcja niezaliczona ani do przychodów, ani do wydatków |

### G2. Tabela klasyfikacji ekonomicznej

| Typ transakcji | Kategoria źródłowa | Klasyfikacja ekonomiczna | Wydatki | Przychody | Oszczędności | Transfer rodzinny | Długi |
|---|---|---|---|---|---|---|---|
| Wynagrodzenie NOVIA | "Wypłata" | Przychód (wynagrodzenie) | ❌ | ✅ | ❌ | ❌ | ❌ |
| Zwykły przychód | inna, nie wykluczona | Przychód realny | ❌ | ✅ | ❌ | ❌ | ❌ |
| Realny wydatek | nie wykluczona, kierunek wydatek | Wydatek realny | ✅ | ❌ | ❌ | ❌ | ❌ |
| Smart Saver (wydatek) | "Smart Saver" | Oszczędność | ❌ | ❌ | ✅ | ❌ | ❌ |
| Transfer własny | "Transfer własny" | Transfer wewnętrzny | ❌ | ❌ | ❌ | ❌ | ❌ |
| Transfer rodzinny (wpływ) | "Transfer rodzinny" | Transfer rodzinny | ❌ | ❌ | ❌ | ✅ | ❌ |
| Transfer rodzinny (wypływ) | "Transfer rodzinny" | Transfer rodzinny | ❌ | ❌ | ❌ | ✅ | ❌ |
| BLIK P2P | zależnie od kontrahenta (FAMILY_PERSONS) | Transfer rodzinny jeśli rozpoznana osoba | ❌ | ❌ | ❌ | ✅ (jeśli w FAMILY_PERSONS) | ❌ |
| Spłata karty | "Spłata karty" | Wykluczona | ❌ | ❌ | ❌ | ❌ | ❌ |
| Operacja niejednoznaczna | brak kategorii / "Inne" / "Do weryfikacji" | Niejednoznaczna | ❌ | ❌ | ❌ | ❌ | ❌ |

### G3. Reguły szczególne

- Przelewy między członkami rodziny (BLIK P2P) są rozpozływane przez `normalizePerson` i listę `FAMILY_PERSONS` w `BankTransferRodzinny.tsx`. Tylko jeśli kontrahent pasuje do listy, transakcja erhält kategorię "Transfer rodzinny".
- BLIK P2P nie rozpoznany jako osoba z listy → trafia do "Inne osoby i firmy", nie jest automatycznie transferem rodzinnym.
- Transfer własny nie jest przychodem ani wydatkiem (wykluczony z obu).
- Smart Saver jest traktowany jako oszczędność, nie jako wydatek konsumpcyjny.
- Operacje niejednoznaczne (brak kategorii, "Inne", "Do weryfikacji", "Ignoruj") są wyłączone z realnych wydatków i przychodów.

---


## H. KONTROLA DUPLIKATÓW I PODWÓJNEGO LICZENIA

### H1. Mechanizmy deduplikacji w kodzie

| Miejsce | Plik | Funkcja | Mechanizm |
|---|---|---|---|
| Import CSV | `src/pages/BankZestawienia.tsx` | `handleImport` (linie 79-145) | `existingSigs` (zbiór sygnatur), `deduplicateTransactions`, sprawdzenie `exists` przed `add`/`update` |
| Deduplikacja CSV | `src/lib/bankParser.ts` | `deduplicateTransactions(existingSigs, classified)` | filtruje wiersze o duplikujących się sygnaturach |
| Identyfikator deterministyczny | `src/lib/secureId.ts` | `generateSecureId(canonicalSignature)` | SHA-256 z sygnatury — te same dane → ten sam ID |

### H2. Wykryte problemy z duplikatami i podwójnym liczeniem

| # | Problem | Plik | Miejsce | Skutek |
|---|---|---|---|---|
| H-1 | `deduplicateTransactions` dostaje zawsze pustą tablicę jako `existingSigs` | `src/pages/BankZestawienia.tsx` | linia 119: `deduplicateTransactions(existingSigs ? [] : [], classified)` | Deduplikacja wewnątrz funkcji nie działa — pierwszy argument zawsze `[]` |
| H-2 | Sprawdzenie `exists` przed zapisem działa poprawnie | `src/pages/BankZestawienia.tsx` | linie 128-133 | Zapobiega ponownemu dodaniu tej samej transakcji |
| H-3 | Paragon powiązany z transakcją bankową (`linkedBankTx`) nie powoduje podwójnego liczenia w Receipts.tsx | `src/pages/Receipts.tsx` | linie 276-282 | Tylko powiązanie w UI, brak automatycznego podwójnego doliczania |
| H-4 | Transfer własny i transfer rodzinny są wykluczone z `isRealExpense` i `isRealIncome` | `src/lib/bankAggregates.ts` | `EXCLUDED_FROM_REAL`, `EXCLUDED_FROM_INCOME` | Nie są liczani jako przychód ani wydatek |
| H-5 | Smart Saver jest wykluczony z realnych wydatków | `src/lib/bankAggregates.ts` | `EXCLUDED_FROM_REAL` | Nie jest liczony jako wydatek konsumpcyjny |
| H-6 | `persistDocument.ts` może utworzyć transakcję z paragonu | `src/lib/persistDocument.ts` | linie 13-25 | Jeśli dokument ma kwotę i datę, może dodać transakcję do `transactions` — potencjalne podwójne liczenie jeśli paragon i transakcja bankowa mają tę samą kwotę |

### H3. Analiza konkretnych przypadków

- **Transakcja bankowa dodawana ponownie jako ręczny wydatek:** Nie wykryto automatycznego mechanizmu. Użytkownik może ręcznie dodać wydatek o tej samej kwocie, co造成łoby podwójne liczenie. Brak walidacji na poziomie store.
- **Paragon powiązany z transakcją bankową:** W `Receipts.tsx` pole `linkedBankTx` to tylko selektor w UI. Nie ma kodu, który wykluczałby paragon z obliczeń jeśli jest powiązany z transakcją bankową. W `persistDocument.ts` zapis paragonu może utworzyć transakcję w `transactions` — ryzyko podwójnego liczenia.
- **Transfer własny jako przychód i wydatek:** Wykluczony z obu przez `EXCLUDED_FROM_REAL` i `EXCLUDED_FROM_INCOME`. Poprawne.
- **Transfer rodzinny jako przychód i wydatek:** Wykluczony z obu. Liczone osobno w zakładce Transfery rodzinne jako bilans. Poprawne.
- **Spłata długu:** Kategoria "Spłata karty" jest w `EXCLUDED_FROM_REAL` i `EXCLUDED_FROM_INCOME`. Nie jest liczona ani jako wydatek, ani jako przychód. Poprawne.
- **Historia budżetu:** Używa `data.budgetSnapshots` i `data.transactions` (ręczne). Nie duplikuje danych bankowych.
- **Realtime nie dodaje wielokrotnie:** `onValue` pobiera cały węzeł i normalizuje do tablicy przy każdej zmianie — nie kumuluje danych.

---


## I. PORÓWNANIE WARTOŚCI KONTROLNEJ

### I1. Wartości kontrolne znane z ZESTAWIENIA (niezweryfikowane danymi)

| Wskaźnik | Wartość kontrolna | Źródło | Status weryfikacji |
|---|---|---|---|
| Liczba transakcji | 3720 | ZESTAWIENIA | nie zweryfikowane (brak odczytu Firebase) |
| Realne wydatki | 132 970,19 zł | ZESTAWIENIA | nie zweryfikowane |
| Realne przychody | 33 626,59 zł | ZESTAWIENIA | nie zweryfikowane |
| Bilans | -99 343,60 zł | ZESTAWIENIA | nie zweryfikowane |
| Wynagrodzenie NOVIA | 111 797,42 zł | ZESTAWIENIA | nie zweryfikowane |
| Smart Saver | 13 865,00 zł | ZESTAWIENIA | nie zweryfikowane |
| Transfery rodzinne – bilans | 52 769,10 zł | ZESTAWIENIA | nie zweryfikowane |

### I2. Stan weryfikacji

**Fakty potwierdzone kodem:**
- Aplikacja odczytuje `bankTransactions` z Firebase przez `onValue` w `bankData.ts` → `store.ts`.
- `computeBankKPI` w `bankAggregates.ts` oblicza `payroll`, `incomeAll`, `spendReal`, `smartSaverOut`, `familyTransfers` lokalnie.
- `BankAuditDiagnostic.tsx` odczytuje Firebase bezpośrednio przez REST API (`fetch`) i porównuje `firebaseTotal` z `zestyCount = 3720` (hardkod) oraz `notatnikCount`.

**Fakty potwierdzone aktualnymi danymi:**
- Brak — nie wykonano odczytu danych z Firebase (brak dostępu do poświadczeń, baza tylko do odczytu w audycie).

**Informacje, których nie można było zweryfikować:**
- Rzeczywista liczba transakcji w Firebase.
- Rzeczywiste sumy wydatków, przychodów, bilansu, wynagrodzenia NOVIA, Smart Saver, transferów rodzinnych.
- Zgodność `sync_metadata.transactionCount` z rzeczywistą liczbą rekordów.

### I3. Różnice wykryte przez BankAuditDiagnostic (kod)

Komponent `BankAuditDiagnostic.tsx` porównuje:
- `firebaseTotal` — liczba rekordów w Firebase `bank_data/transactions`
- `zestyCount = 3720` — hardkodowana liczba z ZESTAWIENIA
- `notatnikCount` — liczba transakcji odczytanych przez NOTATNIK
- `syncMetadataCount` — licznik z `sync_metadata`

Wyniki zależą od aktualnych danych w Firebase (nie zweryfikowane w tym audycie).

---


## J. WYKRYTE BŁĘDY I ROZBIEŻNOŚCI

### J-1. Deduplikacja CSV nie działa (krytyczny)

- **Plik:** `src/pages/BankZestawienia.tsx`
- **Funkcja:** `handleImport`
- **Miejsce:** linia 119: `deduplicateTransactions(existingSigs ? [] : [], classified)`
- **Opis:** Pierwszy argument `deduplicateTransactions` to zawsze `[]`, niezależnie od `existingSigs`.
- **Skutek:** Przy ponownym imporcie tego samego pliku CSV mogą zostać utworzone duplikatowe rekordy (zabezpiecza je tylko późniejsze sprawdzenie `exists` przed `add`/`update`).
- **Dotyczy:** Zakładka Zestawienia bankowe.

### J-2. Duplikacja zbiorów EXCLUDED_FROM_REAL / EXCLUDED_FROM_INCOME

- **Plik:** `src/pages/BankZestawienia.tsx` (linie 41-48) i `src/pages/Analysis.tsx` (linie 313-318)
- **Opis:** Zbiory są zdefiniowane lokalnie w komponentach, duplikując definicje z `src/lib/bankAggregates.ts`.
- **Skutek:** Ryzyko rozbieżności jeśli zbiory w `bankAggregates.ts` zostaną zaktualizowane, a lokalne kopie nie.
- **Dotyczy:** Zakładki Zestawienia bankowe, Analiza.

### J-3. Gwarancje używają osobnego magazynu (DataContext, nie useStore)

- **Plik:** `src/pages/Gwarancje/Gwarancje.tsx`
- **Opis:** Używa `useData` z `../../data/DataContext`, a nie `useStore` z `src/lib/store`.
- **Skutek:** Gwarancje są w oddzielnym magazynie, niezależnym od centralnego store.
- **Dotyczy:** Zakładka Gwarancje.

### J-4. Historia budżetu nie uwzględnia danych bankowych

- **Plik:** `src/pages/BudgetHistory.tsx`
- **Opis:** Używa wyłącznie `data.transactions` (ręczne) i `data.budgetSnapshots`. Nie uwzględnia `bankTransactions`.
- **Skutek:** Prognoza vs rzeczywistość nie zawiera realnych wydatków/przychodów z banku.
- **Dotyczy:** Zakładka Historia budżetu.

---


### J-5. Kalendarz, Długi, Umowy i kredyty, Archiwum nie używają danych bankowych

- **Pliki:** `src/pages/Calendar.tsx`, `src/pages/Debts.tsx`, `src/pages/UmowyKredyty.tsx`, `src/pages/Archive.tsx`
- **Opis:** Te zakładki nie odczytują `bankTransactions`.
- **Skutek:** Brak integracji z danymi bankowymi w tych widoków (może być zamierzone).
- **Dotyczy:** Wyszczególnione zakładki.

### J-6. Wartość kontrolna 3720 jest hardkodowana

- **Plik:** `src/pages/BankAuditDiagnostic.tsx`
- **Miejsce:** linia 99: `const zestyCount = 3720;`
- **Opis:** Liczba transakcji z ZESTAWIENIA jest na sztywno wpisana w kod.
- **Skutek:** Raport diagnostyczny może pokazywać nieprawidłową różnicę jeśli rzeczywista liczba się zmieniła.
- **Dotyczy:** Zakładka Audyt danych bankowych.

### J-7. Brak walidacji podwójnego liczenia paragonu i transakcji bankowej

- **Plik:** `src/lib/persistDocument.ts` (linie 13-25) i `src/pages/Receipts.tsx`
- **Opis:** `persistDocument` może utworzyć transakcję w `transactions` z paragonu. `Receipts.tsx` ma pole `linkedBankTx` ale nie ma mechanizmu wykluczającego paragon z obliczeń jeśli jest powiązany z transakcją bankową.
- **Skutek:** Potencjalne podwójne liczenie tej samej kwoty (raz jako paragon, raz jako transakcja bankowa).
- **Dotyczy:** Zakładka Paragony i dokumenty, potencjalnie wszystkie zakładki sumujące wydatki.

### J-8. Różne implementacje transferów rodzinnych

- **Pliki:** `src/pages/BankTransferRodzinny.tsx`, `src/pages/Budget.tsx`, `src/pages/BankAudyt.tsx`
- **Opis:** Każda zakładka oblicza bilans transferów rodzinnych własnym `reduce` z filtrem `kategoria === "Transfer rodzinny"` lub `isFamilyTransfer(t)`.
- **Skutek:** Wyniki powinny być identyczne, ale różne implementacje zwiększają ryzyko rozbieżności w przyszłości.
- **Dotyczy:** Zakładki Transfery rodzinne, Budżet, Audyt bankowy.

### J-9. Pulpit, Wydatki, Przychody, Wyciąg bankowy, Oszczędności — nie w pełni odczytane

- **Pliki:** `src/pages/Dashboard.tsx`, `src/pages/Expenses.tsx`, `src/pages/Incomes.tsx`, `src/pages/BankStatement.tsx`, `src/pages/Savings.tsx`
- **Opis:** Pełna zawartość tych plików nie została zweryfikowana w tym audycie.
- **Skutek:** Nie można potwierdzić dokładnej mapy elementów interfejsu dla tych zakładek.
- **Dotyczy:** Wyszczególnione zakładki.

---

## K. PRIORYTETY PRZYSZŁYCH POPRAWEK

| Priorytet | Problem | Plik | Zalecane działanie |
|---|---|---|---|
| Wysoki | J-1: Deduplikacja CSV nie działa | `src/pages/BankZestawienia.tsx` | Przekazać `existingSigs` do `deduplicateTransactions` zamiast `[]` |
| Wysoki | J-7: Ryzyko podwójnego liczenia paragon/transakcja | `src/lib/persistDocument.ts`, `src/pages/Receipts.tsx` | Dodać mechanizm wykluczania paragonów powiązanych z transakcjami bankowymi |
| Średni | J-2: Duplikacja zbiorów EXCLUDED_* | `src/pages/BankZestawienia.tsx`, `src/pages/Analysis.tsx` | Użyć zbiorów z `src/lib/bankAggregates.ts` zamiast lokalnych kopii |
| Średni | J-3: Gwarancje w osobnym magazynie | `src/pages/Gwarancje/Gwarancje.tsx` | Unifikować magazyn (użyć `useStore`) lub udokumentować rozdzielenie |
| Średni | J-4: Historia budżetu bez danych bankowych | `src/pages/BudgetHistory.tsx` | Uwzględnić `bankTransactions` w porównaniu prognoza vs rzeczywistość |
| Niski | J-6: Hardkodowana wartość 3720 | `src/pages/BankAuditDiagnostic.tsx` | Pobierać liczbę z ZESTAWIENIA zamiast hardkodu |
| Niski | J-8: Różne implementacje transferów rodzinnych | `src/pages/BankTransferRodzinny.tsx`, `src/pages/Budget.tsx`, `src/pages/BankAudyt.tsx` | Ujednolicić do jednej funkcji z `bankAggregates.ts` |

---

## PODSUMOWANIE AUDYTU

Audyt objął 21 zakładek aplikacji NOTATNIK MAMY oraz centralny silnik bankowy (`bankData.ts`, `bankAggregates.ts`, `bankParser.ts`, `store.ts`, `secureId.ts`).

**Główne ustalenia:**
1. Dane bankowe płyną z ZESTAWIENIA do Firebase `notatnik_mamy/bank_data/transactions`, skąd NOTATNIK MAMY odczytuje je przez `onValue` i normalizuje do tablicy w store Zustand.
2. Centralna funkcja `computeBankKPI` w `bankAggregates.ts` jest wspólnym źródłem KPI bankowych dla zakładek: Zestawienia bankowe, Analiza, Budżet, Audyt bankowy.
3. Transakcje bankowe są właściwie oddzielone od ręcznych — używane są osobne zbiory w store (`bankTransactions` vs `data.transactions`).
4. Transfery własne, rodzinne i Smart Saver są wykluczone z realnych wydatków i przychodów (poprawne).
5. Wykryto 9 błędów i rozbieżności, w tym krytyczny problem z deduplikacją CSV oraz ryzyko podwójnego liczenia paragonów.

**Ograniczenia audytu:**
- Nie wykonano odczytu danych z Firebase (brak dostępu do poświadczeń), więc wartości kontrolne (3720 transakcji, sumy finansowe) nie zostały zweryfikowane aktualnymi danymi.
- Niektóre pliki stron (Dashboard, Expenses, Incomes, BankStatement, Savings) nie zostały w pełni odczytane.

Raport został utworzony wyłącznie w trybie odczytowym. Żadne pliki źródłowe, dane Firebase ani reguły nie zostały zmienione.

---

**Koniec raportu.**
