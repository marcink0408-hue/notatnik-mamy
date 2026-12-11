# Konfiguracja Firebase – MARCIN DOM

Ten plik zawiera instrukcję uruchomienia logowania przez Google oraz bezpiecznej bazy
Firebase Realtime Database dla aplikacji **MARCIN DOM** (wdrożenie na GitHub Pages pod
`marcink0408-hue.github.io/notatnik-mamy/`).

> **Uwaga:** Cline nie ma dostępu do Twojej konsoli Firebase. Wszystkie kroki oznaczone
> jako **[ręczne]** musisz wykonać samodzielnie w Firebase Console.
> Nie zmieniaj konfiguracji innych projektów Firebase – MARCIN DOM wymaga **własnego,
> osobnego projektu**.

---

## 1. Utwórz nowy projekt Firebase MARCIN DOM [ręczne]

1. Zaloguj się w [Firebase Console](https://console.firebase.google.com/).
2. Dodaj projekt → nazwa: `MARCIN DOM` (np. id projektu `marin-dom`).
3. Wyłącz Google Analytics (opcjonalnie) i utwórz projekt.

## 2. Dodaj aplikację internetową [ręczne]

1. W panelu projektu kliknij ikonę `</>` (Add app) → wybierz **Web**.
2. Nazwa aplikacji: `marin-dom-web`.
3. Zaznacz opcję Hostingu Firebase (opcjonalnie) i zarejestruj aplikację.
4. Firebase wyświetli obiekt konfiguracyjny (`firebaseConfig`) – skopiuj go:
   - `apiKey`
   - `authDomain`
   - `databaseURL`
   - `projectId`
   - `storageBucket`
   - `messagingSenderId`
   - `appId`

## 3. Skonfiguruj zmienne środowiskowe [ręczne]

1. W repozytorium znajduje się plik `.env.example` oraz lokalny `.env` (nie jest commity,
   patrz `.gitignore`).
2. W pliku `.env` (lub przez GitHub Secrets – patrz sekcja 9) wpisz wartości z kroku 2:
   ```
   VITE_FIREBASE_API_KEY=...
   VITE_FIREBASE_AUTH_DOMAIN=...
   VITE_FIREBASE_DATABASE_URL=...
   VITE_FIREBASE_PROJECT_ID=...
   VITE_FIREBASE_STORAGE_BUCKET=...
   VITE_FIREBASE_MESSAGING_SENDER_ID=...
   VITE_FIREBASE_APP_ID=...
   VITE_OWNER_EMAIL=twój-adres@gmail.com
   ```
3. `VITE_OWNER_EMAIL` to adres e-mail konta Google, które ma wyłączny dostęp do aplikacji.
   Zastąp `twój-adres@gmail.com` swoim rzeczywistym adresem.
4. **Nie commituj pliku `.env` z prawdziwymi wartościami.**

Firebase web config (apiKey itp.) nie jest hasłem – ochronę zapewniają reguły bazy oraz
uwierzytelnienie właściciela (patrz sekcja 5).

## 4. Reguły bezpieczeństwa Realtime Database [kod w repozytorium]

Plik `database.rules.json` ograniczający dostęp tylko do właściciela:

```json
{
  "rules": {
    "notatnik_mamy": {
      ".read": "auth != null && auth.token.email === 'TWOJ_ADRES_GOOGLE' && auth.token.email_verified === true",
      ".write": "auth != null && auth.token.email === 'TWOJ_ADRES_GOOGLE' && auth.token.email_verified === true"
    }
  }
}
```

**[ręczne]** Wklej powyższą regułę w Firebase Console → Realtime Database → Rules,
zastępując `TWOJ_ADRES_GOOGLE` swoim adresem e-mail z konta Google, a następnie opublikuj.
Nie stosuj publicznych reguł (`.read: true`, `.write: true`).

## 5. Włączenie logowania przez Google [ręczne]

1. Firebase Console → Build → Authentication → Getting started.
2. Załącznik **Sign-in method** → Google → włącz.
3. Wybierz wsparcie e-mail projektu i zapisz.
4. **Authorized domains:** Firebase Console → Authentication → Settings → sekcja
   Authorized domains → dodaj domenę GitHub Pages:
   `marcink0408-hue.github.io` (dodatkowo `localhost` jeśli chcesz testować lokalnie).

## 6. Realtime Database [ręczne]

1. Firebase Console → Build → Realtime Database → Utwórz bazę.
2. Wybierz region (np. europe-west1) i włącz w trybie zamkniętym (locked mode) – reguły
   z pliku `database.rules.json` nadadzą uprawnienia po opublikowaniu.
3. Skopiuj URL bazy do zmiennej `VITE_FIREBASE_DATABASE_URL`.

## 7. Pierwsze logowanie i uprawnienia [ręczne]

1. Wdróż aplikację (sekcja 8) lub uruchom lokalnie (`npm run dev`).
2. Zaloguj się przyciskiem „Zaloguj przez Google” kontem podanym w `VITE_OWNER_EMAIL`.
3. Jeśli logowanie odrzuci konto („Nieuprawnione konto”), sprawdź:
   - czy adres e-mail zgadza się z `VITE_OWNER_EMAIL` i z regułami bazy,
   - czy konto Google jest dodane jako użytkownik projektu Firebase (Users and permissions),
   - czy domena jest na liście Authorized domains.

## 8. Wdrożenie na GitHub Pages [częściowo ręczne]

1. Dodaj w repozytorium GitHub Secrets (Settings → Secrets and variables → Actions):
   `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_DATABASE_URL`,
   `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`,
   `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`, `VITE_OWNER_EMAIL`
   o wartościach z kroku 3. Workflow `.github/workflows/deploy.yml` wstrzykuje je do
   kroku `npm run build`.
2. Włącz GitHub Pages dla repozytorium (Settings → Pages): źródło „GitHub Actions”.
3. Wdróż: push na gałąź `main` lub uruchom workflow ręcznie (workflow_dispatch).
4. Aplikacja będzie dostępna pod:
   `https://marcink0408-hue.github.io/notatnik-mamy/`

## 9. Synchronizacja danych na drugim urządzeniu [ręczne]

1. Zaloguj się na drugim urządzeniu tym samym kontem Google.
2. Aplikacja przywraca sesję automatycznie (trwałość `browserLocalPersistence`) i otwiera
   Pulpit – dane są odczytywane z Twojego Realtime Database.

---

## Czego Cline nie może wykonać (brak dostępu do Firebase Console)

- Utworzenia projektu Firebase MARCIN DOM.
- Dodania aplikacji internetowej i skopiowania `firebaseConfig`.
- Włączenia Authentication → Google oraz dodania domeny `marcink0408-hue.github.io`
  do Authorized domains.
- Utworzenia instancji Realtime Database i opublikowania reguł z `database.rules.json`
  (z właściwym adresem e-mail zamiast `TWOJ_ADRES_GOOGLE`).
- Dodania GitHub Secrets z prawdziwymi kluczami konfiguracyjnymi.
- Włączenia GitHub Pages oraz wdrożenia reguł bazy.

Te kroki należy wykonać ręcznie, zanim logowanie Google i bezpieczna baza zaczną działać.
