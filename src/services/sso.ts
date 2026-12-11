/**
 * Klient sesji SSO MARCIN PLATFORM.
 * Komunikuje się z centralnym backendem sesji (@marcin-platform/sso-backend)
 * za pośrednictwem ciasteczka HttpOnly (credentials: include).
 *
 * Zmienna środowiskowa: VITE_SSO_BACKEND_URL (np. https://sso.marcin-platform.example)
 * Ustawiana w GitHub Secrets / .env. Nie przechowuje sekretów w kodzie.
 */
const BACKEND_URL = (import.meta.env.VITE_SSO_BACKEND_URL || '').replace(/\/$/, '');

export interface SsoUser {
  uid: string;
  email?: string;
  displayName?: string;
}

export interface SsoCustomTokenResult {
  customToken: string;
  user: SsoUser;
}

export const ssoClient = {
  backendUrl: BACKEND_URL,
  configured: !!BACKEND_URL,

  async request(path: string, opts: RequestInit = {}): Promise<Response> {
    if (!BACKEND_URL) {
      throw new Error('Backend SSO nie jest skonfigurowany (VITE_SSO_BACKEND_URL).');
    }
    const headers: Record<string, string> = { ...(opts.headers || {}) };
    if (opts.method === 'POST' && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }
    const res = await fetch(BACKEND_URL + path, {
      credentials: 'include',
      headers,
      ...opts,
    } as RequestInit);
    return res;
  },

  /** Zwraca dane użytkownika jeśli istnieje aktywna sesja SSO (ciasteczko). */
  async verify(): Promise<{ user: SsoUser } | null> {
    try {
      const res = await this.request('/api/session/verify', { method: 'GET' });
      if (!res.ok) return null;
      return (await res.json()) as { user: SsoUser };
    } catch {
      return null;
    }
  },

  /** Wystawia Firebase Custom Token dla użytkownika z aktywną sesją SSO. */
  async customToken(): Promise<SsoCustomTokenResult | null> {
    try {
      const res = await this.request('/api/session/custom-token', { method: 'POST' });
      if (!res.ok) return null;
      return (await res.json()) as SsoCustomTokenResult;
    } catch {
      return null;
    }
  },

  /** Dostarcza token CSRF (double-submit) przed zapytaniami stan-zmieniającymi. */
  async csrfToken(): Promise<void> {
    try { await this.request('/api/session/csrf-token', { method: 'GET' }); } catch {}
  },

  /** Ustanawia sesję SSO w backendzie na podstawie Firebase ID tokena (po zalogowaniu przez Google). */
  async loginWithIdToken(idToken: string): Promise<void> {
    try { await this.request('/api/session/login', { method: 'POST', body: JSON.stringify({ idToken }) }); } catch {}
  },

  /** Wylogowuje z bieżącej aplikacji i globalnie (wszystkie originy). */
  async logout(): Promise<void> {
    try { await this.request('/api/session/logout', { method: 'POST' }); } catch {}
    try { await this.request('/api/session/global-logout', { method: 'POST' }); } catch {}
  },
};