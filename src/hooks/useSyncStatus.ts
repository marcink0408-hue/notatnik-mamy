import { useState, useEffect } from "react";
import { useState, useEffect } from "react";

export type SyncStatus = "idle" | "saving" | "saved" | "offline" | "error";

export function useSyncStatus() {
  const [status, setStatus] = useState<SyncStatus>("idle");
  const [online, setOnline] = useState(typeof navigator !== "undefined" && navigator.onLine);
  useEffect(() => {
    const onO = () => { setOnline(true); setStatus("saved"); };
    const onF = () => { setOnline(false); setStatus("offline"); };
    window.addEventListener("online", onO);
    window.addEventListener("offline", onF);
    return () => { window.removeEventListener("online", onO); window.removeEventListener("offline", onF); };
  }, []);
  return { status, setStatus, online };
}
