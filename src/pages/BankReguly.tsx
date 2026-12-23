// Notatnik Mamy – Reguły i słownik kontrahentów
import { useState, useEffect, useMemo } from "react";
import { useStore } from "@/lib/store";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { FileText, Download, Plus, Trash2, Edit3, Save, Search } from "lucide-react";

export default function BankReguly() {
  const [tab, setTab] = useState<"rules" | "contractors">("rules");
  const [rules, setRules] = useState<{ pattern: string; category: string }[]>([]);
  const [contractors, setContractors] = useState<{ name: string; category: string; count: number }[]>([]);
  const [newPattern, setNewPattern] = useState("");
  const [newCat, setNewCat] = useState("Zakupy spożywcze");
  const [editId, setEditId] = useState<string | null>(null);
  const [editPattern, setEditPattern] = useState("");
  const [editCat, setEditCat] = useState("");

  const CATEGORIES = [
    "Wypłata", "Smart Saver", "Transfer własny", "Transfer rodzinny", "Transfer bankowy",
    "Spłata karty", "Inwestycje (XTB)", "Emerytura", "Zakupy online", "Zakupy spożywcze",
    "Drogeria / Zdrowie", "Transport", "Jedzenie na mieście", "Dom / Ubrania / Zwierzęta",
    "RTV / AGD / Elektryka", "Opłaty / Prawo", "Gotówka", "Media / Abonament", "Czynsz / Gmina",
    "Zwierzęta", "Używki", "Instytucje / transport", "Pozostałe", "Inne", "Do weryfikacji",
  ];

  useEffect(() => {
    setRules([]);
    setContractors([]);
  }, []);

  const addRule = () => {
    if (!newPattern.trim()) return;
    setRules([...rules, { pattern: newPattern.trim(), category: newCat }]);
    setNewPattern("");
  };

  const removeRule = (id: number) => {
    setRules(rules.filter((_, i) => i !== id));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-black text-2xl text-[#eaeaea]">Reguły i słownik kontrahentów</h2>
          <p className="text-[#8a8a8a] text-sm">Zarządzanie regułami klasyfikacji i słownikiem kontrahentów</p>
        </div>
      </div>

      <div className="flex gap-3 mb-4">
        <button
          onClick={() => setTab("rules")}
          className={`px-4 py-2 rounded-lg font-bold transition ${tab === "rules" ? "bg-[#e61e1e] text-white" : "text-[#8a8a8a] hover:text-white hover:bg-[#1e1e1e]"}`}
        >
          Reguły klasyfikacji
        </button>
        <button
          onClick={() => setTab("contractors")}
          className={`px-4 py-2 rounded-lg font-bold transition ${tab === "contractors" ? "bg-[#e61e1e] text-white" : "text-[#8a8a8a] hover:text-white hover:bg-[#1e1e1e]"}`}
        >
          Słownik kontrahentów
        </button>
      </div>
      {tab === "rules" ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <Card header="Reguły klasyfikacji kontrahentów">
              <div className="p-4">
                <div className="flex gap-2 mb-4">
                  <Input
                    label="Nazwa kontrahenta (wzorzec)"
                    value={newPattern}
                    onChange={(e) => setNewPattern(e.target.value)}
                    placeholder="np. ALLEGRO, NOVIA, ZABKA"
                    className="flex-1"
                  />
                  <select
                    value={newCat}
                    onChange={(e) => setNewCat(e.target.value)}
                    className="w-full px-4 py-3 rounded-lg border border-[#2a2a2a] bg-[#0f172a] text-[#eaeaea]"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                  <Button variant="primary" onClick={addRule} size="sm">
                    <Plus size={16} className="mr-1" /> Dodaj
                  </Button>
                </div>

                {rules.length ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="bg-[#1e1e1e]">
                          <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Wzorzec</th>
                          <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Kategoria</th>
                          <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a] text-right">Akcje</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rules.map((r, i) => (
                          <tr key={i} className="border-b border-[#2a2a2a]/50 hover:bg-[#1e1e1e]/50">
                            <td className="px-4 py-2 text-xs text-[#eaeaea]">{r.pattern}</td>
                            <td className="px-4 py-2 text-xs text-[#eaeaea]">{r.category}</td>
                            <td className="px-4 py-2 text-xs text-right">
                              <Button variant="ghost" size="sm" onClick={() => removeRule(i)}>
                                <Trash2 size={16} />
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <EmptyState icon={<FileText size={32} strokeWidth={2} />} title="Brak reguł" description="Dodaj pierwszą regułę klasyfikacji." />
                )}
              </div>
            </Card>
          </div>

          <div className="space-y-6">
            <Card header="Eksport / import">
              <div className="p-4 space-y-4">
                <Button variant="outline" onClick={() => {
                  const json = JSON.stringify({ rules, exportedAt: new Date().toISOString() }, null, 2);
                  const blob = new Blob([json], { type: "application/json" });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = "bank_reguly.json";
                  a.click();
                }} size="sm" className="w-full">
                  <Download size={16} className="mr-1" /> Eksportuj reguły (JSON)
                </Button>
                <Button variant="outline" size="sm" className="w-full">
                  <FileText size={16} className="mr-1" /> Importuj reguły (JSON)
                </Button>
              </div>
            </Card>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <Card header="Słownik kontrahentów">
              <div className="p-4">
                <div className="mb-4">
                  <Input
                    label="Szukaj kontrahenta"
                    placeholder="Wpisz nazwę…"
                    className="w-full"
                  />
                </div>
                {contractors.length ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="bg-[#1e1e1e]">
                          <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Nazwa kanoniczna</th>
                          <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Kategoria</th>
                          <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a] text-right">Operacji</th>
                          <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a] text-right">Akcje</th>
                        </tr>
                      </thead>
                      <tbody>
                        {contractors.map((c, i) => (
                          <tr key={i} className="border-b border-[#2a2a2a]/50 hover:bg-[#1e1e1e]/50">
                            <td className="px-4 py-2 text-xs text-[#eaeaea]">{c.name}</td>
                            <td className="px-4 py-2 text-xs text-[#eaeaea]">{c.category}</td>
                            <td className="px-4 py-2 text-xs text-[#eaeaea] text-right">{c.count}</td>
                            <td className="px-4 py-2 text-xs text-right">
                              <Button variant="ghost" size="sm"><Edit3 size={16} /></Button>
                              <Button variant="ghost" size="sm"><Trash2 size={16} /></Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <EmptyState icon={<FileText size={32} strokeWidth={2} />} title="Brak kontrahentów" description="Słownik będzie wypełniony po pierwszym imporcie CSV." />
                )}
              </div>
            </Card>
          </div>

          <div className="space-y-6">
            <Card header="Eksport słownika">
              <div className="p-4 space-y-4">
                <Button variant="outline" onClick={() => {
                  const json = JSON.stringify({ contractors, exportedAt: new Date().toISOString() }, null, 2);
                  const blob = new Blob([json], { type: "application/json" });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = "bank_kontrahenci.json";
                  a.click();
                }} size="sm" className="w-full">
                  <Download size={16} className="mr-1" /> Eksportuj słownik (JSON)
                </Button>
                <Button variant="outline" size="sm" className="w-full">
                  <FileText size={16} className="mr-1" /> Importuj słownik (JSON)
                </Button>
              </div>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}