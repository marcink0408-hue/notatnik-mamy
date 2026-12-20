// Notatnik Mamy – potwierdzenie usuwania bez kaskady (components/ui/DeleteConfirm.tsx).
// Trzy opcje: usuń tylko dokument (odepnij powiązania), usuń dokument i powiązane rekordy, anuluj.
// Domyślna: bezpieczna opcja primera.

import { useState } from "react";
import { Modal } from "./Modal";
import { Button } from "./Button";
import { AlertTriangle } from "lucide-react";

type DeleteOption = "detach" | "cascade" | "cancel";

interface DeleteConfirmProps {
  isOpen: boolean;
  onClose: () => void;
  onDelete: (option: DeleteOption) => void;
  recordName: string;
  relatedCount: number;
  relatedTypes: string[];
}

export function DeleteConfirm({
  isOpen,
  onClose,
  onDelete,
  recordName,
  relatedCount,
  relatedTypes,
}: DeleteConfirmProps) {
  const [option, setOption] = useState<DeleteOption>("detach");

  if (!isOpen) return null;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Usuń rekord">
      <div className="space-y-4">
        <div className="bg-[#1e1e1e] border border-[#2a2a2a] rounded-xl p-4">
          <div className="flex items-start gap-3">
            <AlertTriangle size={20} className="text-[#ef4444] shrink-0 mt-0.5" />
            <div>
              <div className="font-bold text-[#eaeaea] text-sm">
                Czy na pewno usunąć „{recordName}”?
              </div>
              {relatedCount > 0 && (
                <div className="text-xs text-[#8a8a8a] mt-1">
                  Znaleziono {relatedCount} powiązanych rekordów:{" "}
                  {relatedTypes.join(", ")}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <label
            className="flex items-center gap-3 cursor-pointer select-none p-3 rounded-xl border border-transparent hover:border-[#2a2a2a] hover:bg-[#1e1e1e] transition-colors"
          >
            <input
              type="radio"
              checked={option === "detach"}
              onChange={() => setOption("detach")}
              className="rounded border-[#2a2a2a] text-[#e61e1e] focus:ring-[#e61e1e]"
            />
            <div>
              <div className="font-bold text-[#eaeaea] text-sm">
                Usuń tylko dokument (odepnij powiązania)
              </div>
              <div className="text-xs text-[#8a8a8a]">
                Domyślna, bezpieczna opcja. Powiązane rekordy zostaną.
              </div>
            </div>
          </label>

          <label
            className="flex items-center gap-3 cursor-pointer select-none p-3 rounded-xl border border-transparent hover:border-[#2a2a2a] hover:bg-[#1e1e1e] transition-colors"
          >
            <input
              type="radio"
              checked={option === "cascade"}
              onChange={() => setOption("cascade")}
              className="rounded border-[#2a2a2a] text-[#e61e1e] focus:ring-[#e61e1e]"
            />
            <div>
              <div className="font-bold text-[#eaeaea] text-sm">
                Usuń dokument i powiązane rekordy
              </div>
              <div className="text-xs text-[#8a8a8a]">
                Usunie też wszystkie powiązane transakcje, pozycje, gwarancje i
                zobowiązania.
              </div>
            </div>
          </label>

          <label
            className="flex items-center gap-3 cursor-pointer select-none p-3 rounded-xl border border-transparent hover:border-[#2a2a2a] hover:bg-[#1e1e1e] transition-colors"
          >
            <input
              type="radio"
              checked={option === "cancel"}
              onChange={() => setOption("cancel")}
              className="rounded border-[#2a2a2a] text-[#e61e1e] focus:ring-[#e61e1e]"
            />
            <div>
              <div className="font-bold text-[#eaeaea] text-sm">Anuluj</div>
              <div className="text-xs text-[#8a8a8a]">Anuluj usuwanie.</div>
            </div>
          </label>
        </div>

        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Anuluj
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              onDelete(option);
              onClose();
            }}
          >
            {option === "cascade"
              ? "Usuń wszystko"
              : option === "detach"
              ? "Usuń dokument"
              : "Anuluj"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
