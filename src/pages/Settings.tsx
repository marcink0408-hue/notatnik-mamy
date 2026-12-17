import { useState, useCallback } from "react";
import { useData } from "@/data/DataContext";
import { formatPLN } from "@/utils/format";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";

export default function Settings() {
  const { settings, categories, addRecord, setRecord } = useData();
  const [newCat, setNewCat] = useState("");
  const [newCatType, setNewCatType] = useState("expense");
  const [limit, setLimit] = useState("");

  const settingsRec = settings.find(s => s.id === "app") || {};
  const monthlyLimit = settingsRec.monthlyLimit || 0;

  const handleLimitSave = useCallback(() => {
    if (limit === "") return;
    setRecord("settings", "app", { monthlyLimit: parseFloat(limit) }).catch(() => {});
  }, [limit, setRecord]);

  const handleAddCat = useCallback(() => {
    if (!newCat.trim()) return;
    addRecord("categories", { name: newCat, type: newCatType }).then(() => { setNewCat(""); }).catch(() => {});
  }, [newCat, newCatType, addRecord]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-black text-2xl text-[#eaeaea]">Ustawienia</h2>
          <p className="text-[#8a8a8a] text-sm">Kategorie, limity i preferencje aplikacji</p>
        </div>
      </div>

      <Card header="Miesięczny limit wydatków">
        <div className="p-4">
          <div className="flex gap-3">
            <Input label="Limit (PLN)" type="number" value={limit} onChange={(e) => setLimit(e.target.value)} className="flex-1" />
            <Button variant="primary" onClick={handleLimitSave}>Zapisz limit</Button>
          </div>
          {monthlyLimit > 0 && <div className="mt-2 text-sm text-[#8a8a8a]">Aktualny limit: {formatPLN(monthlyLimit)}</div>}
        </div>
      </Card>

      <Card header="Kategorie">
        <div className="p-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-6">
            <Input label="Nowa kategoria" value={newCat} onChange={(e) => setNewCat(e.target.value)} />
            <select value={newCatType} onChange={(e) => setNewCatType(e.target.value)} className="w-full px-4 py-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] font-bold outline-none focus:border-[#e61e1e]">
              <option value="expense">Wydatki</option>
              <option value="income">Przychody</option>
            </select>
            <Button variant="primary" onClick={handleAddCat}>Dodaj</Button>
          </div>
          <div className="space-y-2">
            {categories.map(c => (
              <div key={c.id} className="flex items-center justify-between p-2 rounded-lg border border-[#2a2a2a] bg-[#1e1e1e]">
                <div className="flex items-center gap-2">
                  <Badge variant={c.type === "expense" ? "expense" : "income"}>{c.type === "expense" ? "Wydatek" : "Przychód"}</Badge>
                  <span className="text-[#eaeaea] font-bold text-sm">{c.name}</span>
                </div>
              </div>
            ))}
            {categories.length === 0 && <div className="text-center py-4 text-[#8a8a8a] text-sm">Brak kategorii</div>}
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
          </div>
        </div>
      </Card>
    </div>
  );
}
