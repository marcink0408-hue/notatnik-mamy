import { useState, useCallback, useMemo } from "react";
import { useData } from "../../data/DataContext";
import { formatPLN, formatDatePL } from "../../utils/format";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import Modal from "../../components/ui/Modal";
import Card from "../../components/ui/Card";
import Badge from "../../components/ui/Badge";
import { PieChart, Pie, Tooltip, ResponsiveContainer } from "recharts";

const CATEGORIES = ["Jedzenie", "Dom", "Transport", "Zdrowie", "Rozrywka", "Ubrania", "Rachunki", "Inne"];

export default function BudgetPage() {
  const { expenses, addRecord, updateRecord, removeRecord, settings } = useData();
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", amount: 0, date: "", category: "Inne", description: "", store: "" });
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("");

  const monthLimit = settings.find(s => s.monthlyLimit !== undefined)?.monthlyLimit || 0;
  const now = new Date();
  const currentMonth = now.toISOString().slice(0, 7);
  const monthExpenses = expenses.filter(e => e.date.startsWith(currentMonth));
  const spent = monthExpenses.reduce((acc, e) => acc + e.amount, 0);
  const pct = monthLimit > 0 ? Math.min((spent / monthLimit) * 100, 100) : 0;

  const filtered = useMemo(() => {
    return expenses.filter(e => {
      const matchSearch = search ? e.name.toLowerCase().includes(search.toLowerCase()) || (e.store || "").toLowerCase().includes(search.toLowerCase()) : true;
      const matchCat = catFilter ? e.category === catFilter : true;
      return matchSearch && matchCat;
    });
  }, [expenses, search, catFilter]);

  const byCategory = useMemo(() => {
    const grouped: Record<string, number> = {};
    monthExpenses.forEach(e => { grouped[e.category] = (grouped[e.category] || 0) + e.amount; });
    return Object.entries(grouped);
  }, [monthExpenses]);

  const handleSave = useCallback(() => {
    if (!form.name || !form.amount || !form.date) return alert("Wypełnij nazwę, kwotę i datę");
    const entry = { name: form.name, amount: form.amount, date: form.date, category: form.category, description: form.description, store: form.store };
    if (editingId) {
      updateRecord("expenses", editingId, entry).then(() => { setOpen(false); }).catch(() => {});
    } else {
      addRecord("expenses", entry).then(() => { setOpen(false); }).catch(() => {});
    }
  }, [form, editingId, addRecord, updateRecord]);

  const handleEdit = (e: any) => {
    setForm({ name: e.name, amount: e.amount, date: e.date, category: e.category, description: e.description || "", store: e.store || "" });
    setEditingId(e.id);
    setOpen(true);
  };

  const handleDelete = (id: string) => {
    if (!confirm("Na pewno usunąć wydatek?")) return;
    removeRecord("expenses", id).catch(() => {});
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-head font-black text-2xl text-[#673AB7]">Budżet pod kontrolą</h2>
          <p className="text-[#666] text-sm">Wydatki, limity i kategorie na wyciągnięcie ręki</p>
        </div>
        <Button variant="primary" onClick={() => { setForm({ name: "", amount: 0, date: "", category: "Inne", description: "", store: "" }); setEditingId(null); setOpen(true); }}>
          + Dodaj wydatek
        </Button>
      </div>

      <div className="bg-white rounded-2xl border border-[#e2e8f0] shadow-sm p-6">
        <div className="flex flex-col lg:flex-row gap-6 items-start lg:items-center">
          <div className="flex-1">
            <div className="text-xs font-bold text-[#666] uppercase tracking-wider mb-1">Limit miesięczny</div>
            <div className="flex items-baseline gap-2 mb-3">
              <span className="text-3xl font-black text-[#673AB7]">{formatPLN(monthLimit || 0)}</span>
            </div>
            <div className="w-full bg-[#f1f5f9] rounded-full h-3">
              <div className="bg-[#673AB7] h-3 rounded-full transition-all duration-500" style={{ width: `${pct}%` }}></div>
            </div>
            <div className="text-sm text-[#666] mt-1">{formatPLN(spent)} wydane z {formatPLN(monthLimit || 0)} ({pct.toFixed(0)}%)</div>
          </div>
          <div className="flex-1">
            <div className="text-xs font-bold text-[#666] uppercase tracking-wider mb-1">Pozostało w limicie</div>
            <div className={`text-2xl font-black ${spent > monthLimit && monthLimit > 0 ? "text-[#EF4444]" : "text-[#10B981]"}`}>
              {formatPLN(Math.max((monthLimit || 0) - spent, 0))}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="lg:col-span-2">
          <Card header="Wydatki">
            <div className="p-4">
              <div className="flex gap-3 mb-4">
                <Input label="Szukaj" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Nazwa lub sklep…" className="flex-1" />
                <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="px-4 py-2.5 rounded-xl border-2 border-[#e2e8f0] bg-[#f8fafc] text-[#673AB7] text-sm font-bold">
                  <option value="">Wszystkie kategorie</option>
                  {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              {filtered.length ? (
                <div className="space-y-2">
                  {filtered.map(e => (
                    <div key={e.id} className="flex items-center justify-between p-3 rounded-xl border border-[#e2e8f0] bg-[#f8fafc]">
                      <div className="flex-1">
                        <div className="text-[#673AB7] font-bold text-sm">{e.name}</div>
                        <div className="text-[12px] text-[#666] font-bold">{formatDatePL(e.date)} {e.store ? "· " + e.store : ""}</div>
                        <div className="mt-1 flex items-center gap-1">
                          <Badge variant="default">{e.category}</Badge>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-[#673AB7]">-{formatPLN(e.amount)}</div>
                        <div className="flex gap-1 mt-1">
                          <Button variant="ghost" size="sm" onClick={() => handleEdit(e)}>Edytuj</Button>
                          <Button variant="danger" size="sm" onClick={() => handleDelete(e.id)}>Usuń</Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-[#666] text-sm">Brak wydatków</div>
              )}
            </div>
          </Card>
        </div>

        <div className="lg:col-span-2">
          <Card header="Wydatki według kategorii (ten miesiąc)">
            <div className="p-4">
              {byCategory.length ? (
                <>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Tooltip />
                        <Pie data={byCategory.map(([name, value]) => ({ name, value }))} dataKey="value" nameKey="name" innerRadius={60} outerRadius={80} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="mt-4 space-y-2">
                    {byCategory.map(([name, value]) => (
                      <div key={name} className="flex justify-between text-sm">
                        <span className="text-[#666] font-bold">{name}</span>
                        <span className="font-black text-[#673AB7]">{formatPLN(value)}</span>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div className="text-center py-8 text-[#666] text-sm">Brak danych</div>
              )}
            </div>
          </Card>
        </div>
      </div>

      <Modal isOpen={open} onClose={() => setOpen(false)} title={editingId ? "Edytuj wydatek" : "Nowy wydatek"}>
        <div className="space-y-4">
          <Input label="Nazwa" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input label="Kwota (PLN)" type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: parseFloat(e.target.value) || 0 })} />
            <Input label="Data" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          </div>
          <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full px-4 py-2.5 rounded-xl border-2 border-[#e2e8f0] bg-[#f8fafc] text-[#673AB7] text-sm font-bold">
            {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
          <Input label="Sklep (opcjonalnie)" value={form.store} onChange={(e) => setForm({ ...form, store: e.target.value })} />
          <Input label="Opis (opcjonalnie)" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>Anuluj</Button>
            <Button variant="primary" onClick={handleSave}>{editingId ? "Zapisz zmiany" : "Dodaj wydatek"}</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}