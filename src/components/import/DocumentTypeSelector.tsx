import { useState, useCallback } from "react";
import { Badge } from "@/components/ui/Badge";

export type ImportDocumentType =
  | "Paragon sklepowy"
  | "Faktura/rachunek"
  | "Pasek wypłaty"
  | "Gwarancja/dowód zakupu"
  | "Umowa"
  | "Kredyt/harmonogram rat"
  | "Zakup internetowy";

const DOC_TYPE_LABELS: Record<ImportDocumentType, string> = {
  "Paragon sklepowy": "Paragon sklepowy",
  "Faktura/rachunek": "Faktura / rachunek (prąd, gaz, czynsz, TV, telefon)",
  "Pasek wypłaty": "Pasek wypłaty",
  "Gwarancja/dowód zakupu": "Gwarancja / dowód zakupu",
  "Umowa": "Umowa",
  "Kredyt/harmonogram rat": "Kredyt / harmonogram rat",
  "Zakup internetowy": "Zakup internetowy",
};

const DOC_TYPE_DESCRIPTIONS: Record<ImportDocumentType, string> = {
  "Paragon sklepowy": "Paragon ze sklepu, stacji paliw, restauracji itp.",
  "Faktura/rachunek": "Faktura VAT, rachunek za media, abonament telefonu/internetu.",
  "Pasek wypłaty": "Pasek wypłaty od pracodawcy (przychód).",
  "Gwarancja/dowód zakupu": "Gwarancja na sprzęt, dowód zakupu z serwisem gwarancyjnym.",
  "Umowa": "Umowa o pracę, najem, dostawę lub inną umowę cywilnoprawną.",
  "Kredyt/harmonogram rat": "Umowa kredytowa, pożyczka z harmonogramem spłat rat.",
  "Zakup internetowy": "Potwierdzenie zakupu w sklepie internetowym (Allegro, Amazon, e-sklep).",
};

export interface DocumentTypeSelectorProps {
  selectedType: ImportDocumentType | null;
  onTypeChange: (type: ImportDocumentType | null) => void;
}

export function DocumentTypeSelector({ selectedType, onTypeChange }: DocumentTypeSelectorProps) {
  const types: ImportDocumentType[] = [
    "Paragon sklepowy",
    "Faktura/rachunek",
    "Pasek wypłaty",
    "Gwarancja/dowód zakupu",
    "Umowa",
    "Kredyt/harmonogram rat",
    "Zakup internetowy",
  ];

  const selectType = useCallback((t: ImportDocumentType) => {
    onTypeChange(selectedType === t ? null : t);
  }, [selectedType, onTypeChange]);

  return (
    <div className="space-y-3">
      <label className="block text-xs font-bold text-[#8a8a8a] uppercase tracking-wide mb-1">
        Typ dokumentu (wymagane przed odczytem)
      </label>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
        {types.map((t) => {
          const active = selectedType === t;
          return (
            <button
              key={t}
              onClick={() => selectType(t)}
              className={`
                w-full p-3 rounded-xl border transition-all
                ${active
                  ? "border-[#e61e1e] bg-[#2a1f1f]/50 text-[#e61e1e]"
                  : "border-[#2a2a2a] bg-[#1e1e1e] text-[#8a8a8a] hover:border-[#e61e1e]/50 hover:text-[#e61e1e]"}
              `}
            >
              <div className="text-xs font-bold">{DOC_TYPE_LABELS[t]}</div>
              <div className="text-[10px] mt-1 opacity-70">{DOC_TYPE_DESCRIPTIONS[t]}</div>
            </button>
          );
        })}
      </div>
      {selectedType && (
        <div className="p-2 rounded-lg border border-[#22c55e]/30 bg-[#1f2a1f]/30 text-xs text-[#22c55e]">
          Wybrano: <span className="font-bold">{DOC_TYPE_LABELS[selectedType]}</span>. Teraz dodaj plik(и).
        </div>
      )}
    </div>
  );
}