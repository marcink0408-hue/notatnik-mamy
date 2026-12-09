import { useEffect, useState } from "react";

export type SyncStatus = "idle" | "saving" | "saved" | "offline" | "error";

export function useSyncStatus() {
  const [status, setStatus] = useState<SyncStatus>("idle");
  const [online, setOnline] = useState(typeof navigator !== "undefined" && navigator.onLine);

  useEffect(() => {
    const handleOnline = () => {
      setOnline(true);
      setStatus("saved");
    };
    const handleOffline = () => {
      setOnline(false);
      setStatus("offline");
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  return { status, setStatus, online };
}
