import { useState, useCallback } from "react";
import { useData } from "@/data/DataContext";
import { formatPLN } from "@/utils/format";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Card } from "@/components/ui/Card";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Plus, MinusCircle } from "lucide-react";

export default function Debts() {
  const { debts, addRecord, updateRecord, removeRecord } = useData();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", total: 0, remaining: 0 });

  const totalDebt = debts.reduce((a, d) => a + d.remainingAmount, 0);
  const totalOriginal = debts.reduce((a, d) => a + d.totalAmount, 0);
  const overallPct = totalOriginal > 0 ? Math.round(((totalOriginal - totalDebt) / totalOriginal) * 100) : 0;

  const handleSave = useCallback(() => {
    if (!form.name || !form.total) return alert("Wypełnij nazwę i kwotę");
    const entry = { name: form.name, totalAmount: form.total, remainingAmount: form.remaining, payments: [] };
    addRecord("debts", entry).then(() => setOpen(false)).catch(() => {});
  }, [form, addRecord]);

  const handlePayment = (id: string, amount: number) => {
    const d = debts.find(x => x.id === id);
    if (d) {
      const newRemaining = Math.max(d.remainingAmount - amount, 0);
      const newPayment = { amount, date: new Date().toISOString(), id: Date.now().toString() };
      updateRecord("debts", id, { remainingAmount: newRemaining, payments: [...d.payments, newPayment] }).catch(() => {});
    }
  };

  const handleDelete = (id: string) => {
    if (!confirm("Na pewno usunąć dług?")) return;
    removeRecord("debts", id).catch(() => {});
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-black text-2xl text-[#eaeaea]">Długi</h2>
          <p className="text-[#8a8a8a] text-sm">Zobowiązania, saldo pozostałe, postęp spłaty</p>
        </div>
        <Button variant="primary" onClick={() => { setForm({ name: "", total: 0, remaining: 0 }); setOpen(true); }}>
          <Plus size={20} /> Dług
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-[#2a2a2a] bg-[#141414] p-5 text-center">
          <div className="text-xs font-bold text-[#8a8a8a] uppercase">Zobowiązania</div>
          <div className="text-2xl font-bold text-[#eaeaea]">{debts.length}</div>
        </div>
        <div className="rounded-2xl border border-[#2a2a2a] bg-[#141414] p-5 text-center">
          <div className="text-xs font-bold text-[#8a8a8a] uppercase">Do spłaty</div>
          <div className="text-2xl font-bold text-[#ef4444]">{formatPLN(totalDebt)}</div>
        </div>
        <div className="rounded-2xl border border-[#2a2a2a] bg-[#141414] p-5 text-center">
          <div className="text-xs font-bold text-[#8a8a8a] uppercase">Kwota początkowa</div>
          <div className="text-2xl font-bold text-[#eaeaea]">{formatPLN(totalOriginal)}</div>
        </div>
        <div className="rounded-2xl border border-[#2a2a2a] bg-[#141414] p-5 text-center">
          <div className="text-xs font-bold text-[#8a8a8a] uppercase">Spłacono</div>
          <div className="text-2xl font-bold text-[#22c55e]">{overallPct}%</div>
        </div>
      </div>

      <div className="rounded-2xl border border-[#2a2a2a] bg-[#141414] p-6">
        <ProgressBar value={overallPct} label="Ogólny postęp spłaty" color="error" />
      </div>

      <Card header="Lista zobowiązań">
        <div className="p-4 space-y-4">
          {debts.map(d => {
            const pct = d.totalAmount > 0 ? Math.min(((d.totalAmount - d.remainingAmount) / d.totalAmount) * 100, 100) : 0;
            return (
              <div key={d.id} className="p-4 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e]">
                <div className="flex justify-between mb-2">
                  <div className="font-bold text-[#eaeaea] text-sm">{d.name}</div>
                  <div className="text-xs text-[#8a8a8a]">{formatPLN(d.remainingAmount)} / {formatPLN(d.totalAmount)}</div>
                </div>
                <ProgressBar value={pct} label="" color="error" />
                <div className="text-xs text-[#8a8a8a] mt-1">{pct.toFixed(0)}% spłacone · pozostało {formatPLN(d.remainingAmount)}</div>
                <div className="flex gap-2 mt-3">
                  <Button variant="ghost" size="sm" onClick={() => handlePayment(d.id, 50)}>Spłać 50 PLN</Button>
                  <Button variant="ghost" size="sm" onClick={() => handlePayment(d.id, 100)}>Spłać 100 PLN</Button>
                  <Button variant="danger" size="sm" onClick={() => handleDelete(d.id)}>Usuń</Button>
                </div>
                {d.payments.length > 0 && (
                  <div className="mt-3 text-xs text-[#8a8a8a]">
                    {d.payments.map(p => <div key={p.id}>- {formatPLN(p.amount)} · {p.date.slice(0, 10)}</div>)}
                  </div>
                )}
              </div>
            );
          })}
          {debts.length === 0 && <div className="text-center py-8 text-[#8a8a8a] text-sm">Brak zobowiązań</div>}
        </div>
      </Card>

      <Modal isOpen={open} onClose={() => setOpen(false)} title="Nowy dług">
        <div className="space-y-4">
          <Input label="Nazwa zobowiązania" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <Input label="Kwota całkowita (PLN)" type="number" value={form.total} onChange={(e) => setForm({ ...form, total: parseFloat(e.target.value) || 0 })} />
          <Input label="Pozostało do spłaty (PLN)" type="number" value={form.remaining} onChange={(e) => setForm({ ...form, remaining: parseFloat(e.target.value) || 0 })} />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>Anuluj</Button>
            <Button variant="primary" onClick={handleSave}>Dodaj dług</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
