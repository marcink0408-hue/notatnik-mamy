# Integracja MARCIN DOM z MARCIN PLATFORM

## 1. Cel

MARCIN DOM (repozytorium `notatnik-mamy`) jest pierwszą aplikacją w ekosystemie MARCIN PLATFORM, która udostępnia swoje funkcje przez wspólny mechanizm integracyjny. Integracja obejmuje:

- centralnego asystenta AI (kontekst danych MARCIN DOM),
- globalną wyszukiwarkę (wyniki z notatek, paragonów, dokumentów, mediów, budżetu),
- centrum powiadomień (gwarancje, nowe paragony, limity budżetu).

Aplikacja pozostaje niezależnym repozitorium z własną bazą Firebase, logowaniem i cyklem wdrożenia. Portal nie zawiera kopii kodu ani danych MARCIN DOM.

## 2. Mechanizm komunikacji

Komunikacja między portalem a MARCIN DOM odbywa się przez **`postMessage`** z ukrytego iframa w portalu do aplikacji MARCIN DOM (obie na tej samej domenie `marcink0408-hue.github.io`, różne ścieżki).

### Kontrakt wiadomości

**Żądanie (portal → MARCIN DOM):**
```json
{
  "type": "MARCIN_DOM_INTEGRATION_REQUEST",
  "id": "md_abc123",
  "action": "ai_context | search | notifications | get_record | ping",
  "payload": { "query": "...", "limit": 10, "collection": "...", "id": "..." },
  "timestamp": "2026-12-11T..."
}
```

**Odpowiedź (MARCIN DOM → portal):**
```json
{
  "type": "MARCIN_DOM_INTEGRATION_RESPONSE",
  "requestId": "md_abc123",
  "success": true,
  "data": { ... },
  "error": null,
  "timestamp": "2026-12-11T..."
}
```

### Walidacja bezpieczeństwa

Każde zdarzenie `postMessage` w MARCIN DOM jest weryfikowane:
- `event.origin` musi równać się `https://marcink0408-hue.github.io`
- `event.source` musi być obiektem `contentWindow` iframa
- `type` musi być `MARCIN_DOM_INTEGRATION_REQUEST`
- Pola `id` (string) i `action` (string) są wymagane

Nieprzepuszczalne wiadomości są ignorowane.

## 3. Adaptery udostępniane przez MARCIN DOM

### Adapter asystenta AI (`ai_context`)

Udostępnia asystentowi bezpieczny, uporządkowany kontekst dotyczący danych MARCIN DOM:

- liczba rekordów w każdej kolekcji (notatki, paragony, dokumenty, media, przychody, wydatki),
- ostatnia aktywność (tytuł, data, link do modułu),
- dane filtrowane po zapytaniu użytkownika.

Zasada minimalnego zakresu danych:
- pobierane są tylko kolekcje jawnie dozwolone (patrz `INTEGRATION_COLLECTIONS`),
- liczba rekordów ograniczona (max 10 na kolekcję, max 50 ogółem),
- nie przesyłane są hasła, klucze API, ustawienia AI ani dane techniczne,
- dane są pobierane tylko na wyraźne zapytanie asystenta (nie cała baza automatycznie).

### Adapter wyszukiwania (`search`)

Umożliwia odnajdywanie w MARCIN DOM:
- notatek (treść, kategoria),
- paragonów (sklep, opis, pozycje, kategoria),
- dokumentów (nazwa, typ, opis, gwarancja),
- rachunków mediów (typ, opis, okres),
- przychodów (źródło, opis),
- wydatków (nazwa, sklep, opis, kategoria).

Każdy wynik zawiera: nazwę, fragment treści, typ danych, informację o pochodzeniu z MARCIN DOM oraz link bezpośredni do rekordu.

### Adapter powiadomień (`notifications`)

Dostarcza rzeczywiste powiadomienia generowane z danych aplikacji:

- **gwarancje** – dokumenty z kończącą się lub wygaśniętą gwarancją,
- **paragony** – nowe paragony z ostatnich 7 dni,
- **budżet** – ostrzeżenie gdy wydatki przekraczają 80% limitu miesięcznego.

Każde powiadomienie zawiera: tytuł, treść, datę, kategorię, źródło (MARCIN DOM), identyfikator rekordu oraz link do odpowiedniego miejsca w aplikacji.

## 4. Kolekcje udostępniane przez integrację

Tylko odczyt, tylko następujące kolekcje:
- `notes` – notatki
- `receipts` – paragony
- `documents` – dokumenty
- `media` – rachunki mediów
- `income` / `incomes` – przychody
- `expenses` – wydatki

Niewydostępniane: `settings` (zawiera klucze AI), `categories`, `chat`, `files`, `bills`, `goals`, `debts`.

## 5. Bezpieczeństwo i prywatność

- Dane są dostarczane wyłącznie zalogowanemu właścicielowi (uwierzytelnienie Firebase Auth, reguły bazy ograniczają dostęp do jednego e-maila właściciela).
- Nie przesyłamy haseł, tokenów, kluczy API ani danych technicznych przez `postMessage`.
- Nie zapisujemy w historii rozmów niepotrzebnych danych osobistych.
- Jeśli prawdziwy model AI nie jest jeszcze skonfigurowany w portalu, adapter działa jako szkielet – asystent informuje o konieczności konfiguracji dostawcy modelu.
- Nie dodajemy płatnych usług ani subskrypcji.

## 6. Inicjalizacja

Most integracyjny jest inicjalizowany w `src/app/App.tsx` po potwierdzeniu tożsamości użytkownika (po `onAuthStateChanged`):

```typescript
import { initPortalBridge } from "../integration";
// ...
try { initPortalBridge(); } catch { /* most opcjonalny */ }
```

## 7. Pliki modułu integracyjnego

- `src/integration/types.ts` – typy TypeScript (wiadomości, wyniki, powiadomienia)
- `src/integration/portal-bridge.ts` – most postMessage, obsługa żądań, walidacja origin/source
- `src/integration/index.ts` – eksport publiczny modułu

## 8. Konfiguracja po stronie portalu

W `marcin-platform/portal/src/js/app-registry.js` wpis `marcin-dom` ma ustawione:
- `aiIntegration: true`
- `searchAdapter: true`
- `notificationAdapter: true`

W `marcin-platform/portal/src/index.html` ładowany jest skrypt `js/marcin-dom-integration.js` i adapter jest rejestrowany w `MARCIN_AI_ASSISTANT`, `MARCIN_GLOBAL_SEARCH` oraz `MARCIN_NOTIFICATIONS`.

## 9. Ograniczenia

- Adapter wymaga, aby użytkownik był zalogowany w MARCIN DOM (Firebase Auth) – iframe udostępnia dane tylko dla uwierzytelnionego właściciela.
- Jeśli iframe MARCIN DOM nie zostanie załadowany (np. brak połączenia), adapter zgłasza się jako niedostępny i portal działą bez danych z tej aplikacji.
- Prawdziwy model AI w portalu wymaga osobnej konfiguracji dostawcy (`AIModelProvider`) – obecnie używany jest `DemoProvider` (szkielet architektoniczny).