// Notatnik Mamy – Oszczędności (pages/Savings.tsx).
// Widok czyta i edytuje wyłącznie przez wspólny magazyn (useStore / @/lib/store).
// Cele oszczędnościowe to transakcje z kategorią "Oszczędności" i kierunkiem "przychód".

import { useState, useCallback } from "react";
import { useStore } from "@/lib/store";
import { formatPLN } from "@/utils/format";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Card } from "@/components/ui/Card";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { DeleteConfirm } from "@/components/ui/DeleteConfirm";
import { ChangeLogView } from "@/components/ui/ChangeLogView";
import { Plus, PiggyBank, MinusCircle } from "lucide-react";

export default function Savings() {
  const { data, add, update, remove, getChangelogFor } = useStore();
  const transactions = data.transactions || [];

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", target: 0, saved: 0, date: "" });
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleteName, setDeleteName] = useState("");
  const [logId, setLogId] = useState<string | null>(null);
  const [logTyp, setLogTyp] = useState("");

  const goals = transactions.filter((t) => t.kierunek === "oszczędności" || (t.kategoria === "Oszczędności" && t.kierunek === "przychód"));

  const totalSaved = goals.reduce((a, g) => a + g.kwota, 0);
  const totalTarget = goals.reduce((a, g) => a + (g.polaRozpoznane?.targetAmount || g.kwota), 0);
  const overallPct = totalTarget > 0 ? Math.round((totalSaved / totalTarget) * 100) : 0;

  const handleSave = useCallback(async () => {
    const missing: string[] = [];
    if (!form.name) missing.push("nazwę");
    if (!form.target) missing.push("kwotę docelową");
    if (missing.length) return alert("Uzupełnij wymagane pola: " + missing.join(", ") + ".");

    const entry = {
      data: form.date || new Date().toISOString().slice(0, 10),
      kwota: form.saved,
      kierunek: "przychód" as const,
      kategoria: "Oszczędności",
      sprzedawca: form.name,
      kanał: "stacjonarny" as const,
      status: "potwierdzony" as const,
      opis: `Cel: ${form.name}, target: ${form.target}`,
    };

    await add("transactions", entry);
    setOpen(false);
  }, [form, add]);

  const handleAddFunds = (id: string, amount: number) => {
    const g = goals.find((x) => x.id === id);
    if (g) {
      update("transactions", g.id, { kwota: g.kwota + amount }).catch(() => {});
    }
  };

  const handleDelete = (id: string, name: string) => {
    setDeleteId(id);
    setDeleteName(name);
    setOpen(false);
  };

  const handleDeleteConfirmed = async (option: "detach" | "cascade" | "cancel") => {
    if (!deleteId) return;
    if (option === "cancel") {
      setDeleteId(null);
      return;
    }
    await remove("transactions", deleteId);
    setDeleteId(null);
    setDeleteName("");
  };

  const handleShowLog = (id: string) => {
    setLogId(id);
    setLogTyp("transakcja");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-black text-2xl text-[#eaeaea]">Oszczędności</h2>
          <p className="text-[#8a8a8a] text-sm">Cele oszczędnościowe, postęp i zgromadzone środki</p>
        </div>
        <Button variant="primary" onClick={() => { setForm({ name: "", target: 0, saved: 0, date: "" }); setOpen(true); }}>
          <Plus size={20} /> Cel
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-[#2a2a2a] bg-[#141414] p-5 text-center">
          <div className="text-xs font-bold text-[#8a8a8a] uppercase">Celów</div>
          <div className="text-2xl font-bold text-[#eaeaea]">{goals.length}</div>
        </div>
        <div className="rounded-2xl border border-[#2a2a2a] bg-[#141414] p-5 text-center">
          <div className="text-xs font-bold text-[#8a8a8a] uppercase">Zgromadzono</div>
          <div className="text-2xl font-bold text-[#22c55e]">{formatPLN(totalSaved)}</div>
        </div>
        <div className="rounded-2xl border border-[#2a2a2a] bg-[#141414] p-5 text-center">
          <div className="text-xs font-bold text-[#8a8a8a] uppercase">Cel łączny</div>
          <div className="text-2xl font-bold text-[#e61e1e]">{formatPLN(totalTarget)}</div>
        </div>
        <div className="rounded-2xl border border-[#2a2a2a] bg-[#141414] p-5 text-center">
          <div className="text-xs font-bold text-[#8a8a8a] uppercase">Postęp</div>
          <div className="text-2xl font-bold text-[#eaeaea]">{overallPct}%</div>
        </div>
      </div>

      <div className="rounded-2xl border border-[#2a2a2a] bg-[#141414] p-6">
        <ProgressBar value={overallPct} label="Ogólny postęp oszczędzania" color="success" />
      </div>

      <Card header="Cele oszczędnościowe">
        <div className="p-4 space-y-4">
          {goals.map((g) => {
            const target = g.polaRozpoznane?.targetAmount || g.kwota;
            const pct = target > 0 ? Math.min((g.kwota / target) * 100, 100) : 0;
            return (
              <div key={g.id} className="p-4 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e]">
                <div className="flex justify-between mb-2">
                  <div className="font-bold text-[#eaeaea] text-sm">{g.sprzedawca}</div>
                  <div className="text-xs text-[#8a8a8a]">{formatPLN(g.kwota)} / {formatPLN(target)}</div>
                </div>
                <ProgressBar value={pct} label="" color="accent" />
                <div className="text-xs text-[#8a8a8a] mt-1">{pct.toFixed(0)}% · brakuje {formatPLN(target - g.kwota)}</div>
                <div className="flex gap-2 mt-3">
                  <Button variant="ghost" size="sm" onClick={() => handleAddFunds(g.id, 50)}>+50 PLN</Button>
                  <Button variant="ghost" size="sm" onClick={() => handleAddFunds(g.id, 100)}>+100 PLN</Button>
                  <Button variant="danger" size="sm" onClick={() => handleDelete(g.id, g.sprzedawca)}>Usuń</Button>
                  <button onClick={() => handleShowLog(g.id)} className="text-[10px] text-[#8a8a8a] underline hover:text-white">Historia</button>
                </div>
              </div>
            );
          })}
          {goals.length === 0 && <div className="text-center py-8 text-[#8a8a8a] text-sm">Brak celów oszczędnościowych</div>}
        </div>
      </Card>

      <Modal isOpen={open} onClose={() => setOpen(false)} title="Nowy cel oszczędnościowy">
        <div className="space-y-4">
          <Input label="Nazwa celu" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <Input label="Kwota docelowa (PLN)" type="number" value={form.target} onChange={(e) => setForm({ ...form, target: parseFloat(e.target.value) || 0 })} />
          <Input label="Kwota obecna (PLN)" type="number" value={form.saved} onChange={(e) => setForm({ ...form, saved: parseFloat(e.target.value) || 0 })} />
          <Input label="Data realizacji" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>Anuluj</Button>
            <Button variant="primary" onClick={handleSave}>Dodaj cel</Button>
          </div>
        </div>
      </Modal>

      <DeleteConfirm
        isOpen={!!deleteId}
        onClose={() => { setDeleteId(null); setDeleteName(""); }}
        onDelete={handleDeleteConfirmed}
        recordName={deleteName}
        relatedCount={0}
        relatedTypes={[]}
      />

      <ChangeLogView isOpen={!!logId} onClose={() => setLogId(null)} rekordId={logId || ""} _typ={logTyp} />
    </div>
  );
}
