// Notatnik Mamy – podgląd historii zmian (components/ui/ChangeLogView.tsx).
// Wyświetla wpisy z dziennika zmian /notatnik/changelog dla danego rekordu.

import { useEffect, useState } from "react";
import { useStore } from "@/lib/store";
import { Modal } from "./Modal";
import { formatDateTimePL } from "@/utils/format";
import { Clock, Loader2 } from "lucide-react";

interface ChangeLogViewProps {
  isOpen: boolean;
  onClose: () => void;
  rekordId: string;
  _typ: string;
}

export function ChangeLogView({
  isOpen,
  onClose,
  rekordId,
  _typ,
}: ChangeLogViewProps) {
  const { getChangelogFor } = useStore();
  const [loading, setLoading] = useState(false);
  const [entries, setEntries] = useState<any[]>([]);

  useEffect(() => {
    if (!isOpen) return;
    setLoading(true);
    const e = getChangelogFor(rekordId);
    setEntries(e);
    setLoading(false);
  }, [isOpen, rekordId, getChangelogFor]);

  if (!isOpen) return null;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Historia zmian">
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Clock size={16} className="text-[#8a8a8a]" />
          <span className="text-sm font-bold text-[#eaeaea]">
            Dziennik zmian dla rekordu
          </span>
        </div>

        {loading ? (
          <div className="p-4 text-center text-[#8a8a8a]">
            <Loader2 size={16} className="animate-spin" />
          </div>
        ) : entries.length === 0 ? (
          <div className="p-4 text-center text-[#8a8a8a]">
            Brak zmian w dzienniku.
          </div>
        ) : (
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {entries.map((e) => (
              <div
                key={e.id}
                className="p-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e]"
              >
                <div className="flex justify-between mb-1">
                  <span className="text-xs font-bold text-[#e61e1e] uppercase">
                    {e.akcja}
                  </span>
                  <span className="text-xs text-[#8a8a8a]">
                    {formatDateTimePL(e.czas || e.createdAt || "")}
                  </span>
                </div>
                <div className="text-sm text-[#eaeaea]">{e.opis}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
}
