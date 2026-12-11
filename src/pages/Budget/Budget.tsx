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
    <div className="space-y-lg flex-col gap-lg">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-md">
        <div>
          <h2 className="font-head font-black text-2xl text-primary">Budżet pod kontrolą</h2>
          <p className="text-muted text-sm">Wydatki, limity i kategorie na wyciągnięcie ręki</p>
        </div>
        <Button variant="primary" onClick={() => { setForm({ name: "", amount: 0, date: "", category: "Inne", description: "", store: "" }); setEditingId(null); setOpen(true); }}>
          + Dodaj wydatek
        </Button>
      </div>

      <div className="bg-card rounded-xl border border-color shadow-card p-lg">
        <div className="flex flex-col lg:flex-row gap-md items-start lg:items-center">
          <div className="flex-1">
            <div className="text-xs font-semibold text-muted uppercase tracking-tight mb-xs">Limit miesięczny</div>
            <div className="flex items-baseline gap-xs mb-sm">
              <span className="text-2xl font-black text-primary">{formatPLN(monthLimit || 0)}</span>
            </div>
            <div className="w-full bg-sidebar-hover rounded-full h-[8px]">
              <div className="bg-primary h-[8px] rounded-full transition-all duration-500" style={{ width: `${pct}%` }}></div>
            </div>
            <div className="text-sm text-muted mt-xs">{formatPLN(spent)} wydane z {formatPLN(monthLimit || 0)} ({pct.toFixed(0)}%)</div>
          </div>
          <div className="flex-1">
            <div className="text-xs font-semibold text-muted uppercase tracking-tight mb-xs">Pozostało w limicie</div>
            <div className={`text-xl font-black ${spent > monthLimit && monthLimit > 0 ? "text-error" : "text-success"}`}>
              {formatPLN(Math.max((monthLimit || 0) - spent, 0))}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-lg">
        <div className="lg:col-span-2">
          <Card header="Wydatki">
            <div className="p-md">
              <div className="flex gap-sm mb-md">
                <Input label="Szukaj" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Nazwa lub sklep…" className="flex-1" />
                <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="w-full field-select">
                  <option value="">Wszystkie kategorie</option>
                  {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              {filtered.length ? (
                <div className="space-y-sm">
                  {filtered.map(e => (
                    <div key={e.id} className="flex items-center justify-between p-sm rounded-lg border border-color bg-sidebar-hover">
                      <div className="flex-1">
                        <div className="text-primary font-bold text-sm">{e.name}</div>
                        <div className="text-xs text-muted font-bold">{formatDatePL(e.date)} {e.store ? "· " + e.store : ""}</div>
                        <div className="mt-xs flex items-center gap-xs">
                          <Badge variant="default">{e.category}</Badge>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-primary">-{formatPLN(e.amount)}</div>
                        <div className="flex gap-xs mt-xs">
                          <Button variant="ghost" size="sm" onClick={() => handleEdit(e)}>Edytuj</Button>
                          <Button variant="danger" size="sm" onClick={() => handleDelete(e.id)}>Usuń</Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-lg text-muted text-sm">Brak wydatków</div>
              )}
            </div>
          </Card>
        </div>

        <div className="lg:col-span-2">
          <Card header="Wydatki według kategorii (ten miesiąc)">
            <div className="p-md">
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
                  <div className="mt-md space-y-sm">
                    {byCategory.map(([name, value]) => (
                      <div key={name} className="flex justify-between text-sm">
                        <span className="text-muted font-bold">{name}</span>
                        <span className="font-black text-primary">{formatPLN(value)}</span>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div className="text-center py-lg text-muted text-sm">Brak danych</div>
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
          <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full field-select">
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