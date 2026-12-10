import { useEffect, useState } from "react";

export type SyncStatus = "idle" | "saving" | "saved" | "offline" | "error";

export default function SyncIndicator() {
  const [status, setStatus] = useState<SyncStatus>(
    typeof navigator !== "undefined" && navigator.onLine ? "saved" : "idle"
  );
  const [online, setOnline] = useState(
    typeof navigator !== "undefined" && navigator.onLine
  );

  useEffect(() => {
    const onOnline = () => {
      setOnline(true);
      setStatus("saved");
    };
    const onOffline = () => {
      setOnline(false);
      setStatus("offline");
    };
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  const label = (() => {
    if (!online) return "Brak połączenia";
    if (status === "saving") return "Zapisywanie…";
    if (status === "saved") return "Zapisano";
    if (status === "error") return "Błąd synchronizacji";
    return "Łączenie z Firebase…";
  })();

  const dotClass = (() => {
    if (!online) return "bg-[#EF4444]";
    if (status === "saving") return "bg-[#F59E0B] animate-pulse";
    if (status === "saved") return "bg-[#22C55E]";
    if (status === "error") return "bg-[#EF4444]";
    return "bg-[#F59E0B]";
  })();

  const retry = () => {
    window.location.reload();
  };

  return (
    <div
      className={`fixed top-4 left-4 z-50 flex items-center gap-2 px-3 py-2 rounded-full text-xs font-head font-bold border shadow-lg transition-colors cursor-pointer
        ${!online
          ? "bg-[#FEE2E2] border-[#F87171] text-[#991B1B]"
          : status === "saving"
          ? "bg-[#FFE3B3] border-[#FFD599] text-[#92400E]"
          : status === "saved"
          ? "bg-[#D1FAE5] border-[#34D399] text-[#065F46]"
          : status === "error"
          ? "bg-[#FEE2E2] border-[#F87171] text-[#991B1B]"
          : "bg-[#FFF5E4] border-[#FFD599] text-[#8E6BC2]"}`}
      onClick={status === "error" || !online ? retry : undefined}
      role="button"
      tabIndex={0}
      aria-label={status === "error" ? "Błąd synchronizacji – odśwież stronę" : label}
    >
      <span className={`w-2 h-2 rounded-full ${dotClass}`}></span>
      <span>{label}{status === "error" ? " (kliknij, aby odświeżyć)" : ""}</span>
    </div>
  );
}

export function useSyncStatus() {
  const [status, setStatus] = useState<SyncStatus>(
    typeof navigator !== "undefined" && navigator.onLine ? "saved" : "idle"
  );
  const [online, setOnline] = useState(
    typeof navigator !== "undefined" && navigator.onLine
  );

  useEffect(() => {
    const onOnline = () => {
      setOnline(true);
      setStatus("saved");
    };
    const onOffline = () => {
      setOnline(false);
      setStatus("offline");
    };
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  return { status, setStatus, online };
}
