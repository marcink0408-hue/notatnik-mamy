/**
 * MARCIN DOM – eksport modułu integracyjnego z MARCIN PLATFORM.
 * Inicjalizacja powinna być wywołana raz przy starcie aplikacji (np. w App.tsx).
 */
export { initPortalBridge, isPortalBridgeActive, APP_ID, APP_NAME, APP_URL, INTEGRATION_COLLECTIONS } from "./portal-bridge";
export type { IntegrationRequest, IntegrationResponse, SearchResult, NotificationItem, AppContextData, IntegrationAction, IntegrationPayload } from "./types";