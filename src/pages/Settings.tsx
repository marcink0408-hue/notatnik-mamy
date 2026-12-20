// Notatnik Mamy – Ustawienia (pages/Settings.tsx).
// Odczytuje i zapisuje wyłącznie przez wspólny magazyn (useStore / @/lib/store).

import { useState, useCallback } from "react";
import { useStore } from "@/lib/store";
import { formatPLN } from "@/utils/format";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { AlertCircle, Trash2, Edit3 } from "lucide-react";

export default function Settings() {
  const { data, add, set: setRecord, remove } = useStore();
  const [newCat, setNewCat] = useState("");
  const [newCatType, setNewCatType] = useState("expense");
  const [editId, setEditId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [editKategoria, setEditKategoria] = useState("Inne");
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleteName, setDeleteName] = useState("");

  const aliases = data.aliases || [];

  const handleAddCat = useCallback(() => {
    if (!newCat.trim()) return;
    add("aliases", {
      rozpoznanyTekst: newCat,
      poprawionaNazwa: newCat,
      kategoria: newCatType === "expense" ? "Inne" : "Inne",
      sprzedawca: undefined,
      zapamiętaneAutomatycznie: false,
    } as any).then(() => { setNewCat(""); }).catch(() => {});
  }, [newCat, newCatType, add]);

  const startEdit = useCallback((a: any) => {
    setEditId(a.id);
    setEditText(a.rozpoznanyTekst);
    setEditKategoria(a.kategoria || "Inne");
  }, []);

  const saveEdit = useCallback(() => {
    if (!editId || !editText.trim()) return;
    setRecord("aliases", editId, {
      rozpoznanyTekst: editText,
      poprawionaNazwa: editText,
      kategoria: editKategoria,
      sprzedawca: undefined,
      zapamiętaneAutomatycznie: false,
    } as any).then(() => { setEditId(null); setEditText(""); }).catch(() => {});
  }, [editId, editText, editKategoria, setRecord]);

  const startDelete = useCallback((id: string, nazwa: string) => {
    setDeleteId(id);
    setDeleteName(nazwa);
  }, []);

  const confirmDelete = useCallback(async () => {
    if (!deleteId) return;
    await remove("aliases", deleteId);
    setDeleteId(null);
    setDeleteName("");
  }, [deleteId, remove]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-black text-2xl text-[#eaeaea]">Ustawienia</h2>
          <p className="text-[#8a8a8a] text-sm">Aliasy produktów, preferencje i informacje o aplikacji</p>
        </div>
      </div>

      <Card header="Aliasy produktów (korekta OCR)">
        <div className="p-4">
          {editId ? (
            <div className="mb-6 p-4 rounded-xl border border-[#e61e1e]/30 bg-[#2a1f1f]/40 space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <Input label="Rozpoznany tekst" value={editText} onChange={(e) => setEditText(e.target.value)} />
                <select value={editKategoria} onChange={(e) => setEditKategoria(e.target.value)} className="w-full px-4 py-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] font-bold outline-none focus:border-[#e61e1e]">
                  <option value="Inne">Inne</option>
                  <option value="Spożywcze">Spożywcze</option>
                  <option value="Chemia i kosmetyki">Chemia i kosmetyki</option>
                  <option value="Elektronika">Elektronika</option>
                  <option value="Odzież">Odzież</option>
                  <option value="Paliwo">Paliwo</option>
                  <option value="Leki">Leki</option>
                  <option value="Opłaty mieszkaniowe">Opłaty mieszkaniowe</option>
                  <option value="Media">Media</option>
                  <option value="Rozrywka">Rozrywka</option>
                </select>
                <div className="flex gap-2">
                  <Button variant="primary" onClick={saveEdit}>Zapisz</Button>
                  <Button variant="ghost" onClick={() => { setEditId(null); setEditText(""); }}>Anuluj</Button>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-6">
              <Input label="Rozpoznany tekst" value={newCat} onChange={(e) => setNewCat(e.target.value)} />
              <select value={newCatType} onChange={(e) => setNewCatType(e.target.value)} className="w-full px-4 py-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] font-bold outline-none focus:border-[#e61e1e]">
                <option value="expense">Wydatek</option>
                <option value="income">Przychód</option>
              </select>
              <Button variant="primary" onClick={handleAddCat}>Dodaj</Button>
            </div>
          )}
          <div className="space-y-2">
            {aliases.map((c) => (
              <div key={c.id} className="flex items-center justify-between p-2 rounded-lg border border-[#2a2a2a] bg-[#1e1e1e]">
                <div className="flex items-center gap-2 flex-1">
                  <Badge variant={c.kategoria === "Inne" ? "expense" : "income"}>{c.kategoria}</Badge>
                  <span className="text-[#eaeaea] font-bold text-sm">{c.rozpoznanyTekst}</span>
                  {c.poprawionaNazwa && c.poprawionaNazwa !== c.rozpoznanyTekst && (
                    <span className="text-[10px] text-[#22c55e] ml-2">→ {c.poprawionaNazwa}</span>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  {editId === c.id ? null : (
                    <button onClick={() => startEdit(c)} className="text-xs text-[#8a8a8a] underline hover:text-white" title="Edytuj">
                      <Edit3 size={12} />
                    </button>
                  )}
                  <button onClick={() => startDelete(c.id, c.rozpoznanyTekst)} className="text-xs text-[#ef4444] underline hover:text-white" title="Usuń">
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            ))}
            {aliases.length === 0 && <div className="text-center py-4 text-[#8a8a8a] text-sm">Brak aliasów</div>}
          </div>
        </div>
      </Card>

      <Card header="O aplikacji">
        <div className="p-4">
          <div className="space-y-2">
            <div className="flex justify-between"><span className="text-[#8a8a8a] text-sm">Nazwa</span><span className="font-bold text-[#eaeaea] text-sm">NOTATNIK</span></div>
            <div className="flex justify-between"><span className="text-[#8a8a8a] text-sm">Wersja</span><span className="font-bold text-[#eaeaea] text-sm">3.0.0</span></div>
            <div className="flex justify-between"><span className="text-[#8a8a8a] text-sm">Baza danych</span><span className="font-bold text-[#eaeaea] text-sm">Firebase Realtime Database</span></div>
            <div className="flex justify-between"><span className="text-[#8a8a8a] text-sm">Dostęp</span><span className="font-bold text-[#e61e1e] text-sm">Bez logowania (publiczny)</span></div>
            <div className="flex justify-between"><span className="text-[#8a8a8a] text-sm">Model danych</span><span className="font-bold text-[#eaeaea] text-sm">Wspólny magazyn (useStore)</span></div>
          </div>
        </div>
      </Card>

      {deleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" onClick={() => { setDeleteId(null); setDeleteName(""); }} />
          <div className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl p-6 max-w-md w-full shadow-2xl">
            <h3 className="text-[#eaeaea] font-bold text-lg mb-2">Usuń alias</h3>
            <p className="text-[#8a8a8a] text-sm mb-6">Czy na pewno chcesz usunąć alias „{deleteName}"? Ta operacji nie można cofnąć.</p>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => { setDeleteId(null); setDeleteName(""); }}>Anuluj</Button>
              <Button variant="danger" onClick={confirmDelete} disabled={deleteId === null}>Usuń</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
