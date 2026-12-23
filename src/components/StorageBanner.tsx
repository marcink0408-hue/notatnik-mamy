// Notatnik Mamy – Storage Banner (components/StorageBanner.tsx).
// Stały baner informujący o dostępności bazy online / trybie lokalnym.

import { useState, useEffect, useCallback } from "react";
import {
  currentMode,
  setStorageMode,
  checkFirebaseAvailability,
  getFirebaseErrorReason,
  setFirebaseError,
} from "@/lib/db";
import { Button } from "@/components/ui/Button";
import { AlertCircle, RefreshCw, Database, Download } from "lucide-react";

export function StorageBanner() {
  const [mode, setMode] = useState<"online" | "local" | "unavailable">("online");
  const [reason, setReason] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [showSync, setShowSync] = useState(false);

  useEffect(() => {
    const avail = checkFirebaseAvailability();
    if (!avail.available) {
      setMode("unavailable");
      setReason(avail.reason || "Baza online niedostępna");
      setFirebaseError(avail.reason || "Baza online niedostępna");
    } else {
      const current = currentMode();
      if (current === "online") {
        // Baza wróciła online - proponuj synchronizację jeśli był tryb lokalny
        setShowSync(true);
      }
      setMode(current);
    }
  }, []);

  const handleUseLocal = useCallback(() => {
    setMode("local");
    setStorageMode("local");
    setShowSync(false);
  }, []);

  const handleRetry = useCallback(async () => {
    setSyncing(true);
    const avail = checkFirebaseAvailability();
    if (avail.available) {
      setMode("online");
      setStorageMode("online");
      setReason(null);
      setFirebaseError(null);
      setShowSync(true);
    }
    setSyncing(false);
  }, []);

  const handleExport = useCallback(() => {
    const data = {
      exportedAt: new Date().toISOString(),
      mode,
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "notatnik-eksport.json";
    a.click();
    URL.revokeObjectURL(url);
  }, [mode]);

  const handleStartSync = useCallback(() => {
    // Baner pozostaje widoczny, aby można było ponowić próbę po anulowaniu.
    // Synchronizacja jest obsługiwana przez rodzica (App.tsx) lub przez zdarzenie
    window.dispatchEvent(new CustomEvent("notatnik:sync-requested"));
  }, []);

  if (mode === "online" && !showSync) return null;

  return (
    <div className="w-full border-b border-[#2a2a2a] bg-[#1a1a1a]">
      <div className="px-6 py-3 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex items-center gap-2 min-w-[0] md:pl-64">
          {mode === "unavailable" ? (
            <AlertCircle size={16} className="text-[#ef4444] shrink-0" />
          ) : (
            <RefreshCw size={16} className="text-[#22c55e] shrink-0" />
          )}
          <span className="text-sm font-bold text-[#eaeaea] break-words max-w-none">
            {mode === "unavailable"
              ? "Baza online niedostępna: zapis nie jest wykonywany."
              : "Baza online ponownie dostępna – wykonaj synchronizację danych"}
          </span>
          {reason && <span className="text-xs text-[#8a8a8a] shrink-0 whitespace-nowrap">({reason})</span>}
        </div>
        <div className="flex flex-wrap gap-2 justify-end">
          {mode === "unavailable" && (
            <Button variant="ghost" size="sm" onClick={handleRetry} disabled={syncing}>
              {syncing ? <RefreshCw size={14} className="animate-spin" /> : <RefreshCw size={14} />} Ponów
            </Button>
          )}
          {mode === "unavailable" && (
            <Button variant="ghost" size="sm" onClick={handleUseLocal}>
              Pracuj lokalnie
            </Button>
          )}
          {showSync && mode !== "unavailable" && (
            <Button variant="primary" size="sm" onClick={handleStartSync} disabled={syncing}>
              <RefreshCw size={14} className={syncing ? "animate-spin" : ""} /> Synchronizuj dane
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={handleExport}>
            <Download size={14} /> Eksportuj dane
          </Button>
        </div>
      </div>
    </div>
  );
}