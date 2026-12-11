/**
 * MARCIN DOM – typy dla mechanizmu integracji z MARCIN PLATFORM.
 * Komunikacja odbywa się przez postMessage z walidacją origin/source.
 * Żadne tokeny, klucze API ani hasła nie są przekazywane przez ten kanał.
 */

export type IntegrationAction =
  | "ping"
  | "ai_context"
  | "search"
  | "notifications"
  | "get_record";

export interface IntegrationRequest {
  type: "MARCIN_DOM_INTEGRATION_REQUEST";
  id: string;
  action: IntegrationAction;
  payload: IntegrationPayload;
  timestamp: string;
}

export interface IntegrationPayload {
  query?: string;
  limit?: number;
  collection?: string;
  id?: string;
  collections?: string[];
}

export interface IntegrationResponse {
  type: "MARCIN_DOM_INTEGRATION_RESPONSE";
  requestId: string;
  success: boolean;
  data: any;
  error?: string;
  timestamp: string;
}

export interface SearchResult {
  id: string;
  title: string;
  description: string;
  type: string;
  source: string;
  url: string;
  date?: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  content: string;
  date: string;
  category: string;
  source: string;
  recordId?: string;
  url?: string;
  read?: boolean;
}

export interface AppContextData {
  appId: string;
  appName: string;
  collections: string[];
  summary: {
    notes: number;
    receipts: number;
    documents: number;
    media: number;
    incomes: number;
    expenses: number;
  };
  recentActivity: Array<{ type: string; title: string; date: string; url: string }>;
}

export const PORTAL_ORIGIN = "https://marcink0408-hue.github.io";
export const MESSAGE_TYPE_REQUEST = "MARCIN_DOM_INTEGRATION_REQUEST";
export const MESSAGE_TYPE_RESPONSE = "MARCIN_DOM_INTEGRATION_RESPONSE";

// Kolekcje udostępniane przez integrację (tylko odczyt, bez ustawień z kluczami AI)
export const INTEGRATION_COLLECTIONS: string[] = [
  "notes",
  "receipts",
  "documents",
  "media",
  "income",
  "expenses",
  "incomes",
];

// Adresy do poszczególnych modułów w aplikacji MARCIN DOM (dla linków w wynikach)
export const MODULE_URLS: Record<string, string> = {
  notes: "/notatnik",
  receipts: "/paragony",
  documents: "/dokumenty",
  media: "/media",
  income: "/przychody",
  expenses: "/budzet",
};