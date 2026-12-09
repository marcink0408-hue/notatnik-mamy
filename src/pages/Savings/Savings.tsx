import { useState, useCallback } from "react";
import { useData } from "../../data/DataContext";
import { formatPLN } from "../../utils/format";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import Modal from "../../components/ui/Modal";
import Card from "../../components/ui/Card";

export default function SavingsPage() {
  const { goals, debts, addRecord } = useData();
  const [open, setOpen] = useState(false);
  const [type, setType] = useState("goal");
  const [form, setForm] = useState({ name: "", target: 0, saved: 0, date: "" });
  const totalGoals = goals.reduce((a, g) => a + g.savedAmount, 0);
  const totalDebts = debts.reduce((a, d) => a + d.remainingAmount, 0);

  const handleSave = useCallback(() => {
    if (!form.name || !form.target) return alert("Wypełnij nazwę i kwotę");
    if (type === "goal") {
      addRecord("goals", { name: form.name, targetAmount: form.target, savedAmount: form.saved, targetDate: form.date }).then(() => setOpen(false)).catch(() => {});
    } else {
      addRecord("debts", { name: form.name, totalAmount: form.target, remainingAmount: form.target - form.saved, payments: [] }).then(() => setOpen(false)).catch(() => {});
    }
  }, [form, type, addRecord]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-head font-black text-2xl text-[#673AB7]">Oszczędności i dług</h2>
          <p className="text-[#666] text-sm">Cele oszczędnościowe i spłata zobowiązań</p>
        </div>
        <Button variant="primary" onClick={() => { setType("goal"); setForm({ name: "", target: 0, saved: 0, date: "" }); setOpen(true); }}>+ Cel</Button>
        <Button variant="outline" onClick={() => { setType("debt"); setForm({ name: "", target: 0, saved: 0, date: "" }); setOpen(true); }}>+ Dług</Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-[#e2e8f0] p-6">
          <div className="text-xs font-bold text-[#666] uppercase">Celów</div>
          <div className="text-2xl font-black text-[#673AB7]">{goals.length}</div>
        </div>
        <div className="bg-white rounded-2xl border border-[#e2e8f0] p-6">
          <div className="text-xs font-bold text-[#666] uppercase">Zgromadzono</div>
          <div className="text-2xl font-black text-[#065F46]">{formatPLN(totalGoals)}</div>
        </div>
        <div className="bg-white rounded-2xl border border-[#e2e8f0] p-6">
          <div className="text-xs font-bold text-[#666] uppercase">Długów</div>
          <div className="text-2xl font-black text-[#991B1B]">{debts.length}</div>
        </div>
        <div className="bg-white rounded-2xl border border-[#e2e8f0] p-6">
          <div className="text-xs font-bold text-[#666] uppercase">Do spłaty</div>
          <div className="text-2xl font-black text-[#991B1B]">{formatPLN(totalDebts)}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="lg:col-span-1">
          <Card header="Cele oszczędnościowe">
            <div className="p-4 space-y-4">
              {goals.map(g => {
                const pct = g.targetAmount > 0 ? Math.min((g.savedAmount / g.targetAmount) * 100, 100) : 0;
                return (
                  <div key={g.id} className="p-4 rounded-xl border border-[#e2e8f0] bg-[#f8fafc]">
                    <div className="flex justify-between mb-2">
                      <div className="font-bold text-[#673AB7] text-sm">{g.name}</div>
                      <div className="text-xs text-[#666]">{formatPLN(g.savedAmount)} / {formatPLN(g.targetAmount)}</div>
                    </div>
                    <div className="w-full bg-[#f1f5f9] rounded-full h-2 mb-1"><div className="bg-[#673AB7] h-2 rounded-full" style={{ width: `${pct}%` }} /></div>
                    <div className="text-xs text-[#666]">{pct.toFixed(0)}% • brakuje {formatPLN(g.targetAmount - g.savedAmount)}</div>
                  </div>
                );
              })}
              {goals.length === 0 && <div className="text-center py-8 text-[#666] text-sm">Brak celów</div>}
            </div>
          </Card>
        </div>
        <div className="lg:col-span-1">
          <Card header="Długi i zobowiązania">
            <div className="p-4 space-y-4">
              {debts.map(d => {
                const pct = d.totalAmount > 0 ? Math.min(((d.totalAmount - d.remainingAmount) / d.totalAmount) * 100, 100) : 0;
                return (
                  <div key={d.id} className="p-4 rounded-xl border border-[#e2e8f0] bg-[#f8fafc]">
                    <div className="flex justify-between mb-2">
                      <div className="font-bold text-[#991B1B] text-sm">{d.name}</div>
                      <div className="text-xs text-[#666]">{formatPLN(d.remainingAmount)} / {formatPLN(d.totalAmount)}</div>
                    </div>
                    <div className="w-full bg-[#f1f5f9] rounded-full h-2 mb-1"><div className="bg-[#EF4444] h-2 rounded-full" style={{ width: `${pct}%` }} /></div>
                    <div className="text-xs text-[#666]">{pct.toFixed(0)}% spłacone • pozostało {formatPLN(d.remainingAmount)}</div>
                  </div>
                );
              })}
              {debts.length === 0 && <div className="text-center py-8 text-[#666] text-sm">Brak długów</div>}
            </div>
          </Card>
        </div>
      </div>
      <Modal isOpen={open} onClose={() => setOpen(false)} title={type === "goal" ? "Nowy cel oszczędnościowy" : "Nowy dług"}>
        <div className="space-y-4">
          <Input label="Nazwa" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <Input label="Kwota docelowa (PLN)" type="number" value={form.target} onChange={(e) => setForm({ ...form, target: parseFloat(e.target.value) || 0 })} />
          <Input label="Kwota obecna (PLN)" type="number" value={form.saved} onChange={(e) => setForm({ ...form, saved: parseFloat(e.target.value) || 0 })} />
          {type === "goal" && <Input label="Data realizacji" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>Anuluj</Button>
            <Button variant="primary" onClick={handleSave}>{type === "goal" ? "Dodaj cel" : "Dodaj dług"}</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}