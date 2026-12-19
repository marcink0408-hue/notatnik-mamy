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
import { AlertCircle, RefreshCw, Database, Download, Upload } from "lucide-react";

export function StorageBanner() {
  const [mode, setMode] = useState<"online" | "local" | "unavailable">("online");
  const [reason, setReason] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    const avail = checkFirebaseAvailability();
    if (!avail.available) {
      setMode("unavailable");
      setReason(avail.reason || "Baza online niedostępna");
      setFirebaseError(avail.reason || "Baza online niedostępna");
    } else {
      setMode(currentMode());
    }
  }, []);

  const handleUseLocal = useCallback(() => {
    setMode("local");
    setStorageMode("local");
  }, []);

  const handleRetry = useCallback(() => {
    const avail = checkFirebaseAvailability();
    if (avail.available) {
      setMode("online");
      setStorageMode("online");
      setReason(null);
      setFirebaseError(null);
    }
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

  if (mode === "online") return null;

  return (
    <div className="w-full border-b border-[#2a2a2a] bg-[#1a1a1a]">
      <div className="px-6 py-3 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex items-center gap-2">
          {mode === "unavailable" ? (
            <AlertCircle size={16} className="text-[#ef4444] shrink-0" />
          ) : (
            <Database size={16} className="text-[#f59e0b] shrink-0" />
          )}
          <span className="text-sm font-bold text-[#eaeaea]">
            {mode === "unavailable"
              ? "Baza online niedostępna: zapis nie jest wykonywany."
              : "Tryb lokalny: dane zapisane tylko w tej przeglądarce, nie w bazie online"}
          </span>
          {reason && <span className="text-xs text-[#8a8a8a]">({reason})</span>}
        </div>
        <div className="flex gap-2">
          {mode === "unavailable" && (
            <Button variant="ghost" size="sm" onClick={handleRetry} disabled={syncing}>
              {syncing ? <RefreshCw size={14} className="animate-spin" /> : <RefreshCw size={14} />} Ponów
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={handleUseLocal}>
            Pracuj lokalnie
          </Button>
          <Button variant="ghost" size="sm" onClick={handleExport}>
            <Download size={14} /> Eksportuj dane
          </Button>
        </div>
      </div>
    </div>
  );
}