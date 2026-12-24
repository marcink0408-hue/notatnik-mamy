import { useState, useCallback } from "react";
import { useData } from "../../data/DataContext";
import { formatPLN } from "../../utils/format";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import Modal from "../../components/ui/Modal";
import Card from "../../components/ui/Card";

export default function UmowyKredytyPage() {
  const { debts, incomes, addRecord, updateRecord, removeRecord } = useData();

  const [open, setOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", type: "kredyt", total: 0, remaining: 0, date: "" });

  const LOAN_TYPES = [
    { value: "kredyt", label: "Kredyt" },
    { value: "umowa", label: "Umowa" },
    { value: "leasing", label: "Leasing" },
    { value: "inne", label: "Inne" },
  ];

  const totalLoans = debts.reduce((a, d) => a + d.totalAmount, 0);
  const totalRemaining = debts.reduce((a, d) => a + d.remainingAmount, 0);

  const handleSave = useCallback(() => {
    if (!form.name || !form.total) return alert("Wypełnij nazwę i kwotę");
    const debtData = {
      name: form.name,
      totalAmount: form.total,
      remainingAmount: form.remaining,
      payments: [],
    };
    if (editingId) {
      updateRecord("debts", editingId, debtData).then(() => {
        setOpen(false);
        setEditingId(null);
      });
    } else {
      addRecord("debts", debtData).then(() => setOpen(false));
    }
  }, [form, editingId, addRecord, updateRecord]);

  const handleEdit = (d: any) => {
    setForm({ name: d.name, type: d.type || "kredyt", total: d.totalAmount, remaining: d.remainingAmount, date: d.date || "" });
    setEditingId(d.id);
    setOpen(true);
  };

  const handleDelete = (id: string) => {
    setDeletingId(id);
    setDeleteOpen(true);
  };

  const confirmDelete = useCallback(() => {
    if (!deletingId) return;
    removeRecord("debts", deletingId).then(() => {
      setDeleteOpen(false);
      setDeletingId(null);
    });
  }, [deletingId, removeRecord]);

  return (
    <div className="space-y-lg flex-col gap-lg">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-md">
        <div>
          <h2 className="font-head font-black text-2xl text-primary">Umowy i kredyty</h2>
          <p className="text-muted text-sm">Ewidencja umów kredytowych i zobowiązań długoterminowych</p>
        </div>
        <Button variant="primary" onClick={() => { setForm({ name: "", type: "kredyt", total: 0, remaining: 0, date: "" }); setEditingId(null); setOpen(true); }}>
          + Dodaj umowę/kredyt
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-md">
        <div className="bg-card rounded-xl border border-color shadow-card p-md">
          <div className="text-xs font-bold text-muted uppercase">Łączna kwota</div>
          <div className="text-2xl font-black text-primary">{formatPLN(totalLoans)}</div>
        </div>
        <div className="bg-card rounded-xl border border-color shadow-card p-md">
          <div className="text-xs font-bold text-muted uppercase">Do spłaty</div>
          <div className="text-2xl font-black text-[#991B1B]">{formatPLN(totalRemaining)}</div>
        </div>
        <div className="bg-card rounded-xl border border-color shadow-card p-md">
          <div className="text-xs font-bold text-muted uppercase">Liczba umów</div>
          <div className="text-2xl font-black text-primary">{debts.length}</div>
        </div>
        <div className="bg-card rounded-xl border border-color shadow-card p-md">
          <div className="text-xs font-bold text-muted uppercase">Spłacono</div>
          <div className="text-2xl font-black text-[#065F46]">{formatPLN(totalLoans - totalRemaining)}</div>
        </div>
      </div>

      <div className="bg-card rounded-xl border border-color shadow-card overflow-hidden">
        <div className="p-md">
          {debts.length ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-md">
              {debts.map((d) => {
                const pct = d.totalAmount > 0 ? Math.min(((d.totalAmount - d.remainingAmount) / d.totalAmount) * 100, 100) : 0;
                return (
                  <div key={d.id} className="p-md rounded-lg border border-color shadow-card bg-[#f8fafc]">
                    <div className="flex justify-between mb-xs">
                      <div className="font-head font-bold text-sm text-primary">{d.name}</div>
                      <div className="text-xs text-muted">{formatPLN(d.remainingAmount)} / {formatPLN(d.totalAmount)}</div>
                    </div>
                    <div className="w-full bg-[#f1f5f9] rounded-full h-2 mb-xs">
                      <div className="bg-[#5B2C8E] h-2 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="text-xs text-muted mb-sm">{pct.toFixed(0)}% spłacone • pozostało {formatPLN(d.remainingAmount)}</div>
                    <div className="flex gap-xs">
                      <Button variant="ghost" size="sm" onClick={() => handleEdit(d)}>Edytuj</Button>
                      <Button variant="danger" size="sm" onClick={() => handleDelete(d.id)}>Usuń</Button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-lg">
              <div className="text-muted text-sm">Brak zapisanych umów i kredytów</div>
            </div>
          )}
        </div>
      </div>

      <Modal
        isOpen={open}
        onClose={() => setOpen(false)}
        title={editingId ? "Edytuj umowę/kredyt" : "Nowa umowa / kredyt"}
      >
        <div className="space-y-4">
          <Input
            label="Nazwa umowy / kredytu"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className="w-full field-select">
              {LOAN_TYPES.map((t) => (<option key={t.value} value={t.value}>{t.label}</option>))}
            </select>
            <Input label="Kwota całkowita (PLN)" type="number" value={form.total} onChange={(e) => setForm({ ...form, total: parseFloat(e.target.value) || 0 })} />
            <Input label="Pozostało do spłaty (PLN)" type="number" value={form.remaining} onChange={(e) => setForm({ ...form, remaining: parseFloat(e.target.value) || 0 })} />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Anuluj
            </Button>
            <Button variant="primary" onClick={handleSave}>
              {editingId ? "Zapisz zmiany" : "Dodaj umowę/kredyt"}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Potwierdź usunięcie"
      >
        <div className="space-y-4">
          <p className="text-sm">Czy na pewno chcesz usunąć to zobowiązanie?</p>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setDeleteOpen(false)}>
              Anuluj
            </Button>
            <Button variant="danger" onClick={confirmDelete}>
              Usuń
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}