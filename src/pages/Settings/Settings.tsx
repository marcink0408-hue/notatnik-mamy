import { useState, useCallback } from "react";
import { useData } from "../../data/DataContext";
import { useAuth } from "../../hooks/useAuth";
import { formatPLN } from "../../utils/format";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import Card from "../../components/ui/Card";
import Badge from "../../components/ui/Badge";

export default function SettingsPage({ user, onLogout }: { user: any; onLogout: () => void }) {
  const { settings, categories, addRecord, setRecord, updateRecord } = useData();
  const { logout } = useAuth();
  const [newCat, setNewCat] = useState("");
  const [newCatType, setNewCatType] = useState("expense");
  const [limit, setLimit] = useState("");
  const [aiProvider, setAiProvider] = useState("");
  const [aiKey, setAiKey] = useState("");
  const [aiModel, setAiModel] = useState("");
  const [aiEndpoint, setAiEndpoint] = useState("");

  const settingsRec = settings.find(s => s.id === "app") || {};
  const aiRec = settings.find(s => s.id === "ai") || {};

  const handleLimitSave = useCallback(() => {
    if (limit === "") return;
    setRecord("settings", "app", { monthlyLimit: parseFloat(limit) }).catch(() => {});
  }, [limit, setRecord]);

  const handleAddCat = useCallback(() => {
    if (!newCat.trim()) return;
    addRecord("categories", { name: newCat, type: newCatType }).then(() => { setNewCat(""); }).catch(() => {});
  }, [newCat, newCatType, addRecord]);

  const handleAiSave = useCallback(() => {
    setRecord("settings", "ai", { aiProvider, aiApiKey: aiKey, aiModel, aiEndpoint }).catch(() => {});
  }, [aiProvider, aiKey, aiModel, aiEndpoint, setRecord]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-head font-black text-2xl text-[#673AB7]">Ustawienia – Dopasuj i zacznij</h2>
          <p className="text-[#666] text-sm">Kategorie, limity, konfiguracja AI i preferencje</p>
        </div>
      </div>

      <Card header="Miesięczny limit wydatków">
        <div className="p-4">
          <div className="flex gap-3">
            <Input label="Limit (PLN)" type="number" value={limit} onChange={(e) => setLimit(e.target.value)} className="flex-1" />
            <Button variant="primary" onClick={handleLimitSave}>Zapisz limit</Button>
          </div>
          {settingsRec.monthlyLimit !== undefined && <div className="mt-2 text-sm text-[#666]">Aktualny limit: {formatPLN(settingsRec.monthlyLimit)}</div>}
        </div>
      </Card>

      <Card header="Kategorie">
        <div className="p-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
            <Input label="Nowa kategoria" value={newCat} onChange={(e) => setNewCat(e.target.value)} />
            <select value={newCatType} onChange={(e) => setNewCatType(e.target.value)} className="w-full px-4 py-2.5 rounded-xl border-2 border-[#e2e8f0] bg-[#f8fafc] text-[#673AB7] text-sm font-bold">
              <option value="expense">Wydatki</option>
              <option value="income">Przychody</option>
            </select>
            <Button variant="primary" onClick={handleAddCat}>Dodaj</Button>
          </div>
          <div className="space-y-2">
            {categories.map(c => (
              <div key={c.id} className="flex items-center justify-between p-2 rounded-lg border border-[#e2e8f0] bg-[#f8fafc]">
                <div className="flex items-center gap-2">
                  <Badge variant={c.type === "expense" ? "default" : "income"}>{c.type === "expense" ? "Wydatek" : "Przychód"}</Badge>
                  <span className="text-[#673AB7] font-bold text-sm">{c.name}</span>
                </div>
              </div>
            ))}
            {categories.length === 0 && <div className="text-center py-4 text-[#666] text-sm">Brak kategorii</div>}
          </div>
        </div>
      </Card>

      <Card header="Konfiguracja Asystenta AI">
        <div className="p-4">
          <div className="space-y-4">
            <Input label="Dostawca (openai/openrouter/gemini)" value={aiProvider} onChange={(e) => setAiProvider(e.target.value)} />
            <Input label="Endpoint API" value={aiEndpoint} onChange={(e) => setAiEndpoint(e.target.value)} placeholder="https://..." />
            <Input label="Model" value={aiModel} onChange={(e) => setAiModel(e.target.value)} placeholder="gpt-4o-mini" />
            <Input label="Klucz API" type="password" value={aiKey} onChange={(e) => setAiKey(e.target.value)} placeholder="sk-..." />
            <Button variant="primary" onClick={handleAiSave}>Zapisz konfigurację AI</Button>
            <p className="text-xs text-[#666] mt-2">Konfiguracja jest zapisywana w Twoim prywatnym koncie Firebase (dostęp tylko po zalogowaniu kontem Google właściciela).</p>
          </div>
        </div>
      </Card>

      <Card header="Informacje o aplikacji">
        <div className="p-4">
          <div className="space-y-2">
            <div className="flex justify-between"><span className="text-[#666] text-sm">Nazwa</span><span className="font-bold text-[#673AB7] text-sm">MARCIN DOM</span></div>
            <div className="flex justify-between"><span className="text-[#666] text-sm">Wersja</span><span className="font-bold text-[#673AB7] text-sm">2.0.0</span></div>
            <div className="flex justify-between"><span className="text-[#666] text-sm">Baza danych</span><span className="font-bold text-[#673AB7] text-sm">Firebase Realtime Database (tylko właściciel)</span></div>
            <div className="flex justify-between"><span className="text-[#666] text-sm">Uwierzytelnianie</span><span className="font-bold text-[#22C55E] text-sm">Firebase Authentication (Google)</span></div>
            <div className="mt-4">
              <Button variant="primary" onClick={onLogout}>Wyloguj</Button>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}