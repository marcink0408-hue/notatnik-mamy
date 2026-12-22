// Jedno wspólne okno weryfikacji dla wszystkich typów dokumentów.
import { useEffect, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import type { PendingDocument } from "@/pages/DocumentImport";
import type { ImportDocumentType } from "@/components/import/DocumentTypeSelector";
import { ALL_CATEGORIES } from "@/lib/categories2";
import { extract, FIELDS, loadProfile, pick, Phrases, saveProfile } from "@/lib/ocr/fields";
import { linesOf } from "@/lib/ocr/universalParser";
import { redactText } from "@/lib/redact";

export interface DocumentVerificationModalProps {
  isOpen: boolean; onClose: () => void; document: PendingDocument; aliases?: unknown[];
  onSave: (entry: any, docType: ImportDocumentType) => void; saving: boolean;
  ocrSpaceStage?: string | null; ocrSpaceStageText?: string;
}
const input = "w-full px-3 py-2 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] text-sm";
const num = (v: any) => Number(String(v || "").replace(/\s/g, "").replace(",", ".")) || 0;
const key = (s: string) => s.toLowerCase().replace(/[^a-z0-9ąćęłńóśźż]/g, "").slice(0, 80);

export function DocumentVerificationModal({ isOpen, onClose, document: doc, onSave, saving }: DocumentVerificationModalProps) {
  const lines = linesOf(doc.ocrText).filter((l) => !l.startsWith("--- Strona"));
  const [form, setForm] = useState<Record<string, string>>(() => ({ ...extract(doc.ocrText), kategoria: "Inne" }));
  const [items, setItems] = useState<any[]>(() => ((doc.parserResult as any).pola?.items?.value || []).map((i: any) => ({ ...i, oryginał: i.nazwa })));
  const [active, setActive] = useState("");
  const [learned, setLearned] = useState<Phrases>({});
  const [remember, setRemember] = useState(true);
  const nip = form.nip.replace(/\D/g, "");

  useEffect(() => {
    let stale = false;
    (async () => {
      const [own, global] = await Promise.all([loadProfile(nip.length === 10 ? nip : ""), loadProfile("global")]);
      if (stale || (!own && !global)) return;
      setForm((f) => ({ ...f, ...extract(doc.ocrText, own, global), nip: f.nip, ...(own?.nazwa ? { kontrahent: own.nazwa } : {}), kategoria: own?.kategoria || f.kategoria }));
      setItems((list) => list.map((i) => ({ ...i, ...(own?.produkty?.[key(i.oryginał)] || {}) })));
    })().catch(() => {});
    return () => { stale = true; };
  }, [nip]);

  const choose = (index: number) => {
    if (!active) return;
    const { value, phrase } = pick(lines, index, active);
    setForm((f) => ({ ...f, [active]: value }));
    if (phrase) setLearned((l) => ({ ...l, [active]: { [phrase.l]: phrase.o } }));
    setActive("");
  };
  const edit = (i: number, patch: any) => setItems((list) => list.map((it, n) => (n === i ? { ...it, ...patch } : it)));

  const save = async () => {
    const total = num(form.total);
    const clean = items.map(({ oryginał, ...it }) => ({ ...it, wartość: num(it.wartość) }));
    if (remember) {
      const produkty = Object.fromEntries(items.filter((i) => key(i.oryginał || "")).map((i) => [key(i.oryginał), { nazwa: i.nazwa, kategoria: i.kategoria }]));
      try {
        if (nip.length === 10) await saveProfile(nip, { nazwa: form.kontrahent, kategoria: form.kategoria, produkty }, learned);
        if (Object.keys(learned).length) await saveProfile("global", {}, learned);
      } catch { window.alert("Nie udało się zapisać zwrotów."); }
    }
    const complete = form.kontrahent && form.date && (total || doc.docType === "Umowa");
    onSave({
      typ: doc.docType, nazwaPliku: doc.file.name, sprzedawca: form.kontrahent, kategoria: form.kategoria,
      rok: Number(form.date.slice(0, 4)) || new Date().getFullYear(), miesiąc: Number(form.date.slice(5, 7)) || new Date().getMonth() + 1,
      status: complete ? "potwierdzony" : "do_uzupelnienia",
      polaRozpoznane: {
        ...form, total, store: form.kontrahent, numerDokumentu: form.numer, dataZakupu: form.date, dataZakończenia: form.koniec, dataKońca: form.koniec,
        pozostałeRat: form.liczbaRat, produkt: items[0]?.nazwa || form.kontrahent, items: clean, surowyTekst: redactText(doc.ocrText),
      },
    }, doc.docType);
  };

  const sum = items.reduce((a, i) => a + num(i.wartość), 0);
  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`${doc.docType} – ${doc.file.name}`} fullScreen>
      <div className="grid md:grid-cols-2 gap-4 p-4 overflow-y-auto h-full">
        <div className="space-y-2">
          <p className="text-xs text-[#8a8a8a]">Naciśnij „wskaż” przy polu, potem wiersz z odczytu. Zwrot zostanie zapamiętany.</p>
          {FIELDS.map((f) => (
            <div key={f.key} className="flex items-end gap-2">
              <label className="flex-1 text-xs text-[#8a8a8a]">{f.label}
                <input className={input} type={f.kind === "date" ? "date" : "text"} value={form[f.key] || ""} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })} />
              </label>
              <button className={`px-2 py-2 rounded-xl border text-xs ${active === f.key ? "border-[#e61e1e] text-[#e61e1e]" : "border-[#2a2a2a] text-[#8a8a8a]"}`} onClick={() => setActive(f.key)}>wskaż</button>
            </div>
          ))}
          <label className="block text-xs text-[#8a8a8a]">Kategoria
            <select className={input} value={form.kategoria} onChange={(e) => setForm({ ...form, kategoria: e.target.value })}>{ALL_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
          </label>
          <p className="text-xs text-[#eaeaea]">Pozycje: {items.length}, suma {sum.toFixed(2)} zł</p>
          {items.map((it, i) => (
            <div key={i} className="flex gap-1">
              <input className={input} value={it.nazwa} onChange={(e) => edit(i, { nazwa: e.target.value })} />
              <input className={`${input} !w-24`} value={it.wartość} onChange={(e) => edit(i, { wartość: e.target.value })} />
              <select className={`${input} !w-32`} value={it.kategoria} onChange={(e) => edit(i, { kategoria: e.target.value })}>{[...new Set([it.kategoria, ...ALL_CATEGORIES])].map((c) => <option key={c}>{c}</option>)}</select>
              <button className="px-2 text-[#ef4444]" onClick={() => setItems(items.filter((_, n) => n !== i))}>✕</button>
            </div>
          ))}
          <button className="text-xs text-[#8a8a8a]" onClick={() => setItems([...items, { nazwa: "", ilość: 1, wartość: 0, kategoria: "Inne" }])}>+ dodaj pozycję</button>
          <label className="flex gap-2 text-xs text-[#eaeaea]"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />Zapamiętaj poprawki</label>
          <button disabled={saving} onClick={save} className="w-full py-3 rounded-xl bg-[#e61e1e] text-white font-bold">{saving ? "Zapisuję…" : "Zapisz"}</button>
        </div>
        <div>
          {lines.map((l, i) => (
            <button key={i} onClick={() => choose(i)} className={`block w-full text-left text-xs font-mono px-2 py-1 text-[#eaeaea] ${active ? "hover:bg-[#e61e1e]/30" : ""}`}>{l}</button>
          ))}
        </div>
      </div>
    </Modal>
  );
}
export default DocumentVerificationModal;
