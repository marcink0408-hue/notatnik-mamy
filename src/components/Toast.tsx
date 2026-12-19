// Notatnik Mamy – Toast (components/Toast.tsx).
// Wyświetla komunikaty z db.ts (subscribeToasts).

import { useEffect, useState } from "react";
import { subscribeToasts } from "@/lib/db";
import { X, CheckCircle2, AlertCircle } from "lucide-react";

export function Toast() {
  const [toasts, setToasts] = useState<Array<{ id: string; message: string; type: "success" | "error" | "warning" }>>([]);

  useEffect(() => {
    const unsub = subscribeToasts((t) => setToasts(t));
    return () => unsub();
  }, []);

  const dismiss = (id: string) => {
    setToasts((ts) => ts.filter((t) => t.id !== id));
  };

  const iconByType = (type: string) => {
    if (type === "success") return <CheckCircle2 size={16} className="text-[#22c55e]" />;
    if (type === "warning") return <AlertCircle size={16} className="text-[#f59e0b]" />;
    return <AlertCircle size={16} className="text-[#ef4444]" />;
  };

  return (
    <div className="fixed top-20 right-4 z-50 flex flex-col gap-2 pointer-events-none">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`
            pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-xl border text-xs font-bold
            min-w-[260px] max-w-md
            ${
              t.type === "success"
                ? "border-[#22c55e]/50 bg-[#1f2a1f]/80 text-[#22c55e]"
                : t.type === "warning"
                ? "border-[#f59e0b]/50 bg-[#3a2a1f]/80 text-[#f59e0b]"
                : "border-[#ef4444]/50 bg-[#2a1f1f]/80 text-[#ef4444]"
            }
          `}
        >
          {iconByType(t.type)}
          <span className="text-[#eaeaea]">{t.message}</span>
          <button onClick={() => dismiss(t.id)} className="ml-auto text-[#8a8a8a] hover:text-white">
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}