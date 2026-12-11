/**
 * MARCIN DOM – most integracyjny z MARCIN PLATFORM (postMessage).
 * Nasłuchuje wiadomości z portalu i odpowiada na nie używając istniejących
 * mechanizmów aplikacji (Firebase, dbService). Nie przekazuje tokenów ani kluczy API.
 */
import { dbService, type Collection } from "../services/database";
import { formatPLN, formatDatePL } from "../utils/format";
import {
  PORTAL_ORIGIN,
  MESSAGE_TYPE_REQUEST,
  MESSAGE_TYPE_RESPONSE,
  INTEGRATION_COLLECTIONS,
  MODULE_URLS,
  IntegrationRequest,
  IntegrationResponse,
  SearchResult,
  NotificationItem,
  AppContextData,
} from "./types";

const APP_ID = "marcin-dom";
const APP_NAME = "MARCIN DOM";
const APP_URL = "https://marcink0408-hue.github.io/notatnik-mamy/";
const MAX_NOTIFICATIONS = 20;

let bridgeInitialized = false;

function isTrustedSource(event: MessageEvent): boolean {
  if (event.origin !== PORTAL_ORIGIN) return false;
  if (!event.source) return false;
  return true;
}

function makeResponse(requestId: string, success: boolean, data: any, error?: string): IntegrationResponse {
  return { type: MESSAGE_TYPE_RESPONSE, requestId, success, data, error, timestamp: new Date().toISOString() };
}

function collectionToType(collection: string): string {
  const map: Record<string, string> = {
    notes: "Notatka", receipts: "Paragon", documents: "Dokument",
    media: "Rachunek", income: "Przychód", expenses: "Wydatek", incomes: "Przychód",
  };
  return map[collection] || collection;
}

function makeSnippet(record: any, collection: string): string {
  switch (collection) {
    case "notes": return record.text || "";
    case "receipts": return [record.store, record.description, record.items].filter(Boolean).join(" ").trim();
    case "documents": return [record.description, record.type, record.warrantyEnd].filter(Boolean).join(" ").trim();
    case "media": return [record.description, record.type, record.periodFrom, record.periodTo].filter(Boolean).join(" ").trim();
    case "income": case "incomes": return [record.source, record.description].filter(Boolean).join(" ").trim();
    case "expenses": return [record.store, record.description, record.category].filter(Boolean).join(" ").trim();
    default: return String(record.name || record.text || record.source || "");
  }
}

function recordUrl(collection: string, id: string): string {
  const module = MODULE_URLS[collection] || "/";
  return `${APP_URL}${module}#${id}`;
}

function sendResponse(source: MessageEvent["source"] | null, response: IntegrationResponse): void {
  if (!source) return;
  try { source.postMessage(response, PORTAL_ORIGIN); } catch { /* ignore */ }
}
async function getRecord(collection: string, id: string): Promise<{ success: boolean; data?: any; error?: string }> {
  if (!INTEGRATION_COLLECTIONS.includes(collection)) {
    return { success: false, error: `Kolekcja '${collection}' nie jest udostępniona` };
  }
  try {
    const record = await dbService.getOnce(collection as Collection, id);
    if (!record) return { success: false, error: "Rekord nie znaleziony" };
    return { success: true, data: record };
  } catch (e: any) { return { success: false, error: e.message || "Błąd odczytu rekordu" }; }
}

async function fetchAIContext(query: string, limit: number): Promise<{ success: boolean; data?: AppContextData; error?: string }> {
  try {
    const qLower = (query || "").toLowerCase();
    const all: Record<string, any[]> = {};
    await Promise.all(
      INTEGRATION_COLLECTIONS.map(async (c) => {
        try { all[c] = await dbService.getOnce(c as Collection, "all") || []; } catch { all[c] = []; }
      })
    );
    const filterByQuery = (items: any[]) => {
      if (!qLower) return items.slice(0, limit);
      return items.filter((r) => String(r.text || r.store || r.name || r.source || r.description || r.category || r.type || "").toLowerCase().includes(qLower));
    };
    const fn = filterByQuery(all.notes || []).slice(0, limit);
    const fr = filterByQuery(all.receipts || []).slice(0, limit);
    const fd = filterByQuery(all.documents || []).slice(0, limit);
    const fm = filterByQuery(all.media || []).slice(0, limit);
    const fi = filterByQuery(all.income || all.incomes || []).slice(0, limit);
    const fe = filterByQuery(all.expenses || []).slice(0, limit);
    const recentActivity = [
      ...fn.map((n: any) => ({ type: "notatka", title: n.text.slice(0, 60), date: n.createdAt, url: recordUrl("notes", n.id) })),
      ...fr.map((r: any) => ({ type: "paragon", title: `${r.store} – ${formatPLN(r.total)}`, date: r.createdAt, url: recordUrl("receipts", r.id) })),
      ...fd.map((d: any) => ({ type: "dokument", title: d.name, date: d.createdAt, url: recordUrl("documents", d.id) })),
      ...fm.map((m: any) => ({ type: "rachunek", title: `${m.type} – ${formatPLN(m.amount)}`, date: m.createdAt, url: recordUrl("media", m.id) })),
      ...fi.map((i: any) => ({ type: "przychód", title: `${i.source} – +${formatPLN(i.amount)}`, date: i.createdAt, url: recordUrl("income", i.id) })),
      ...fe.map((e: any) => ({ type: "wydatek", title: `${e.name} – -${formatPLN(e.amount)}`, date: e.createdAt, url: recordUrl("expenses", e.id) })),
    ].sort((a: any, b: any) => b.date.localeCompare(a.date));
    const data: AppContextData = {
      appId: APP_ID, appName: APP_NAME, collections: INTEGRATION_COLLECTIONS,
      summary: { notes: all.notes?.length || 0, receipts: all.receipts?.length || 0, documents: all.documents?.length || 0, media: all.media?.length || 0, incomes: all.income?.length || all.incomes?.length || 0, expenses: all.expenses?.length || 0 },
      recentActivity: recentActivity.slice(0, 20),
    };
    return { success: true, data };
  } catch (e: any) { return { success: false, error: e.message || "Błąd pobierania kontekstu AI" }; }
}
async function searchRecords(query: string, limit: number): Promise<{ success: boolean; data?: SearchResult[]; error?: string }> {
  try {
    const qLower = (query || "").toLowerCase();
    const all: Record<string, any[]> = {};
    await Promise.all(
      INTEGRATION_COLLECTIONS.map(async (c) => {
        try { all[c] = await dbService.getOnce(c as Collection, "all") || []; } catch { all[c] = []; }
      })
    );
    const results: SearchResult[] = [];
    INTEGRATION_COLLECTIONS.forEach((collection) => {
      const items = all[collection] || [];
      items.forEach((r) => {
        const searchable = [r.text, r.store, r.name, r.source, r.description, r.category, r.type, r.warrantyEnd, r.periodFrom, r.periodTo].filter(Boolean).join(" ").toLowerCase();
        if (!qLower || searchable.includes(qLower)) {
          results.push({
            id: r.id, title: r.name || r.text || r.store || r.source || "Bez nazwy",
            description: makeSnippet(r, collection).slice(0, 160),
            type: collectionToType(collection), source: APP_NAME,
            url: recordUrl(collection, r.id), date: r.createdAt || r.date || r.updatedAt,
          });
        }
      });
    });
    results.sort((a, b) => (b.date || "").localeCompare(a.date || ""));
    results.splice(limit);
    return { success: true, data: results };
  } catch (e: any) { return { success: false, error: e.message || "Błąd wyszukiwania" }; }
}

async function fetchNotifications(): Promise<{ success: boolean; data?: NotificationItem[]; error?: string }> {
  try {
    const notifications: NotificationItem[] = [];
    const now = new Date();
    const thirtyDaysLater = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    try {
      const docs = await dbService.getOnce("documents" as Collection, "all");
      (docs || []).forEach((d: any) => {
        if (d.warrantyEnd) {
          const end = new Date(d.warrantyEnd);
          if (end < thirtyDaysLater && end >= now) {
            notifications.push({ id: `doc-warranty-${d.id}`, title: "Gwarancja kończy się wkrótce", content: `Dokument "${d.name}" – gwarancja do ${formatDatePL(d.warrantyEnd)}`, date: d.updatedAt || d.createdAt, category: "gwarancja", source: APP_NAME, recordId: d.id, url: recordUrl("documents", d.id) });
          }
          if (end < now) {
            notifications.push({ id: `doc-expired-${d.id}`, title: "Gwarancja wygasła", content: `Dokument "${d.name}" – gwarancja wygasła ${formatDatePL(d.warrantyEnd)}`, date: d.updatedAt || d.createdAt, category: "gwarancja", source: APP_NAME, recordId: d.id, url: recordUrl("documents", d.id) });
          }
        }
      });
    } catch {}
    try {
      const receipts = await dbService.getOnce("receipts" as Collection, "all");
      (receipts || []).forEach((r: any) => {
        const d = new Date(r.createdAt);
        if (d >= sevenDaysAgo) {
          notifications.push({ id: `receipt-new-${r.id}`, title: "Nowy paragon", content: `${r.store} – ${formatPLN(r.total)} (${r.category})`, date: r.createdAt, category: "paragon", source: APP_NAME, recordId: r.id, url: recordUrl("receipts", r.id) });
        }
      });
    } catch {}
    try {
      const settings = await dbService.getOnce("settings" as Collection, "app");
      const monthLimit = settings?.monthlyLimit;
      if (monthLimit) {
        const currentMonth = now.toISOString().slice(0, 7);
        const expenses = await dbService.getOnce("expenses" as Collection, "all");
        const monthExpenses = (expenses || []).filter((e: any) => e.date.startsWith(currentMonth));
        const spent = monthExpenses.reduce((acc: number, e: any) => acc + e.amount, 0);
        const pct = (spent / monthLimit) * 100;
        if (pct >= 80) {
          notifications.push({ id: `budget-limit-${currentMonth}`, title: "Zbliżasz się do limitu budżetu", content: `Wydano ${formatPLN(spent)} z ${formatPLN(monthLimit)} (${pct.toFixed(0)}%) w tym miesiącu`, date: new Date().toISOString(), category: "budżet", source: APP_NAME, url: `${APP_URL}budzet` });
        }
      }
    } catch {}
    notifications.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    notifications.splice(MAX_NOTIFICATIONS);
    return { success: true, data: notifications };
  } catch (e: any) { return { success: false, error: e.message || "Błąd pobierania powiadomień" }; }
}
async function handleRequest(req: IntegrationRequest, source: MessageEvent["source"] | null): Promise<void> {
  const { id, action, payload } = req;
  const respond = (success: boolean, data?: any, error?: string) => sendResponse(source, makeResponse(id, success, data, error));
  try {
    switch (action) {
      case "ping":
        respond(true, { appId: APP_ID, appName: APP_NAME, version: "2.0.0", status: "ok", collections: INTEGRATION_COLLECTIONS });
        break;
      case "ai_context": {
        const result = await fetchAIContext(payload.query || "", Math.min(payload.limit || 10, 50));
        respond(result.success, result.data, result.error);
        break;
      }
      case "search": {
        const result = await searchRecords(payload.query || "", Math.min(payload.limit || 10, 50));
        respond(result.success, result.data, result.error);
        break;
      }
      case "notifications": {
        const result = await fetchNotifications();
        respond(result.success, result.data, result.error);
        break;
      }
      case "get_record": {
        if (!payload.collection || !payload.id) { respond(false, undefined, "Wymagane: collection i id"); break; }
        const result = await getRecord(payload.collection, payload.id);
        respond(result.success, result.data, result.error);
        break;
      }
      default:
        respond(false, undefined, `Nieznana akcja: ${action}`);
        break;
    }
  } catch (e: any) {
    respond(false, undefined, e.message || "Błąd wewnętrzny");
  }
}

export function initPortalBridge(): void {
  if (bridgeInitialized || typeof window === "undefined") return;
  bridgeInitialized = true;
  window.addEventListener("message", async (event: MessageEvent) => {
    if (!isTrustedSource(event)) return;
    const data = event.data as IntegrationRequest;
    if (!data || data.type !== MESSAGE_TYPE_REQUEST) return;
    if (!data.id || typeof data.id !== "string") return;
    if (!data.action || typeof data.action !== "string") return;
    await handleRequest(data, event.source);
  });
  console.log(`[MARCIN_DOM] Most integracyjny zainicjalizowany (appId: ${APP_ID})`);
}

export function isPortalBridgeActive(): boolean {
  return typeof window !== "undefined" && !!PORTAL_ORIGIN;
}

export { APP_ID, APP_NAME, APP_URL, INTEGRATION_COLLECTIONS };