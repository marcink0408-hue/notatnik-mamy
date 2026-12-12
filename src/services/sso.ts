/**
 * Klient sesji SSO MARCIN PLATFORM.
 *
 * Architektura bez third-party cookies:
 *  - Wszystkie aplikacje ekosystemu korzystają z JEDNEGO centralnego projektu Firebase
 *    (`marcin-dom`) do uwierzytelniania. Firebase Auth przechowuje sesję w IndexedDB
 *    na tym samym originie (`marcink0408-hue.github.io`), więc sesja jest automatycznie
 *    współdzielona między wszystkimi aplikacjami — bez ciasteczek cross-origin.
 *  - Backend SSO (@marcin-platform/sso-backend) służy wyłącznie do globalnego wylogowania:
 *    wywołuje `revokeRefreshTokens(uid)` we wszystkich skonfigurowanych projektach Firebase,
 *    unieważniając sesje i odświeżanie tokenów we wszystkich aplikacjach.
 *  - Komunikacja z backendem odbywa się przez nagłówek `Authorization: Bearer <idToken>`
 *    (nie przez ciasteczka HttpOnly SameSite=None).
 *
 * Zmienna środowiskowa: VITE_SSO_BACKEND_URL (np. https://marcin-platform-sso.onrender.com)
 * Ustawiana w GitHub Secrets / .env. Nie przechowuje sekretów w kodzie.
 */
const BACKEND_URL = (import.meta.env.VITE_SSO_BACKEND_URL || 'https://marcin-platform-sso.onrender.com').replace(/\/$/, '');

export interface SsoUser {
  uid: string;
  email?: string;
  displayName?: string;
}

export interface SsoCustomTokenResult {
  customToken: string;
  user: SsoUser;
}

/** Pobiera aktualny Firebase ID token (wymaga zalogowanego użytkownika w lokalnym Auth). */
let csrfToken: string | null = null;

async function ensureCsrfToken(backendUrl: string): Promise<string | null> {
  if (csrfToken) return csrfToken;
  try {
    const res = await fetch(backendUrl + '/api/session/csrf-token', {
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
    });
    if (res.ok) {
      const data = await res.json();
      csrfToken = (data as { csrfToken?: string }).csrfToken || null;
    }
  } catch { /* ignore */ }
  return csrfToken;
}

async function currentIdToken(getIdToken: () => Promise<string | null>): Promise<string | null> {
  try {
    return await getIdToken();
  } catch {
    return null;
  }
}

async function bearerRequest(backendUrl: string, path: string, idToken: string | null, opts: RequestInit = {}): Promise<Response> {
  if (!backendUrl) {
    throw new Error('Backend SSO nie jest skonfigurowany (VITE_SSO_BACKEND_URL).');
  }
  const headers: Record<string, string> = { ...(opts.headers || {}) };
  if (idToken) headers['Authorization'] = 'Bearer ' + idToken;
  if (opts.method === 'POST' && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  const isPost = (opts.method || 'GET').toUpperCase() === 'POST';
  if (isPost) {
    const token = await ensureCsrfToken(backendUrl);
    if (token) headers['X-CSRF-Token'] = token;
  }
  const res = await fetch(backendUrl + path, {
    credentials: 'include',
    headers,
    ...opts,
  } as RequestInit);
  return res;
}

export const ssoClient = {
  backendUrl: BACKEND_URL,
  configured: !!BACKEND_URL,

  /** Ustanawia sesję SSO w backendzie na podstawie Firebase ID tokena (po zalogowaniu przez Google). */
  async loginWithIdToken(idToken: string): Promise<void> {
    try {
      await bearerRequest(BACKEND_URL, '/api/session/login', idToken, {
        method: 'POST',
        body: JSON.stringify({ idToken }),
      });
    } catch {}
  },

  /** Wylogowuje globalnie (wszystkie aplikacje) – wywołuje backend global-logout z Bearer idToken. */
  async logout(getIdToken: () => Promise<string | null>): Promise<void> {
    const token = await currentIdToken(getIdToken);
    try {
      if (token) await bearerRequest(BACKEND_URL, '/api/session/global-logout', token, { method: 'POST' });
    } catch {}
    try {
      if (token) await bearerRequest(BACKEND_URL, '/api/session/logout', token, { method: 'POST' });
    } catch {}
  },

  /** Wystawia Firebase Custom Token dla użytkownika z aktywną sesją SSO (opcjonalnie, dla aplikacji
   *  używających innego projektu Firebase niż projekt portalu). */
  async customToken(idToken: string | null, projectId?: string): Promise<SsoCustomTokenResult | null> {
    if (!BACKEND_URL || !idToken) return null;
    try {
      const res = await bearerRequest(BACKEND_URL, '/api/session/custom-token', idToken, {
        method: 'POST',
        body: JSON.stringify({ projectId }),
      });
      if (!res.ok) return null;
      return (await res.json()) as SsoCustomTokenResult;
    } catch {
      return null;
    }
  },
};