// Notatnik Mamy – Oszczędności (pages/Savings.tsx).
// Widok czyta i edytuje wyłącznie przez wspólny magazyn (useStore / @/lib/store).
// Cele oszczędnościowe to transakcje z kategorią "Oszczędności" i kierunkiem "przychód".

import { useState, useCallback, useMemo } from "react";
import { useStore } from "@/lib/store";
import { formatPLN, formatDatePL } from "@/utils/format";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Card } from "@/components/ui/Card";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { DeleteConfirm } from "@/components/ui/DeleteConfirm";
import { ChangeLogView } from "@/components/ui/ChangeLogView";
import { Plus, PiggyBank, MinusCircle } from "lucide-react";
import { isSmartSaver, isSmartSaverOut, isSmartSaverIn } from "@/lib/bankAggregates";

export default function Savings() {
  const { data, bankTransactions, add, update, remove, getChangelogFor } = useStore();
  const transactions = data.transactions || [];
  const bankTx = bankTransactions || [];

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

  // Smart Saver z banku (ZESTAWIENIA → Firebase) – odkładanie środków,
  // nie jest wydatkiem konsumpcyjnym ani nowym przychodem.
  const smartSaverOps = useMemo(() => bankTx.filter(isSmartSaver), [bankTx]);
  const smartSaverOut = smartSaverOps.filter(isSmartSaverOut);
  const smartSaverIn = smartSaverOps.filter(isSmartSaverIn);
  const smartSaverTotalOut = smartSaverOut.reduce((a, t) => a + Math.abs(t.kwota || 0), 0);
  const smartSaverTotalIn = smartSaverIn.reduce((a, t) => a + (t.kwota || 0), 0);
  const smartSaverSaldo = smartSaverTotalIn - smartSaverTotalOut;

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

      {bankTx.length > 0 && (
        <Card header="Smart Saver – dane bankowe (ZESTAWIENIA)" className="border-[#38bdf8]/50">
          <div className="p-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
              <div className="rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] p-4 text-center">
                <div className="text-xs font-bold text-[#38bdf8] uppercase">Wpłacono (odłożone)</div>
                <div className="text-2xl font-bold text-[#eaeaea]">{formatPLN(smartSaverTotalIn)}</div>
              </div>
              <div className="rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] p-4 text-center">
                <div className="text-xs font-bold text-[#ef4444] uppercase">Wypłacono ze Smart Saver</div>
                <div className="text-2xl font-bold text-[#eaeaea]">{formatPLN(smartSaverTotalOut)}</div>
              </div>
              <div className="rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] p-4 text-center">
                <div className="text-xs font-bold text-[#eaeaea] uppercase">Saldo Smart Saver</div>
                <div className={`text-2xl font-bold ${smartSaverSaldo >= 0 ? "text-[#22c55e]" : "text-[#ef4444]"}`}>{formatPLN(smartSaverSaldo)}</div>
              </div>
              <div className="rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] p-4 text-center">
                <div className="text-xs font-bold text-[#8a8a8a] uppercase">Liczba operacji</div>
                <div className="text-2xl font-bold text-[#eaeaea]">{smartSaverOps.length}</div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#1e1e1e]">
                    <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Data</th>
                    <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Kontrahent</th>
                    <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Tytuł</th>
                    <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a] text-right">Kwota</th>
                    <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Kierunek</th>
                    <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Plik</th>
                  </tr>
                </thead>
                <tbody>
                  {[...smartSaverOps].sort((a, b) => String(b.data || "").localeCompare(String(a.data || ""))).map((t) => {
                    const isOut = t.kierunek === "wydatek";
                    return (
                      <tr key={t.id} className="border-b border-[#2a2a2a]/50 hover:bg-[#1e1e1e]/50">
                        <td className="px-4 py-2 text-xs text-[#eaeaea]">{formatDatePL(t.data)}</td>
                        <td className="px-4 py-2 text-xs text-[#eaeaea]">{t.sprzedawca || t.contractorCanon || t.contractorRaw || "-"}</td>
                        <td className="px-4 py-2 text-xs text-[#eaeaea]">{t.opis || (t as any).originalTitle || "-"}</td>
                        <td className="px-4 py-2 text-xs font-bold text-right">{`${isOut ? "-" : "+"}${formatPLN(Math.abs(t.kwota || 0))}`}</td>
                        <td className="px-4 py-2 text-xs">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${isOut ? "bg-[#ef4444]/20 text-[#ef4444]" : "bg-[#22c55e]/20 text-[#22c55e]"}`}>
                            {isOut ? "Wypłata" : "Wpłata"}
                          </span>
                        </td>
                        <td className="px-4 py-2 text-xs text-[#8a8a8a] truncate max-w-[120px]">{t.bankSource || t.bank || "-"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="text-[11px] text-[#8a8a8a] mt-3">
              Smart Saver to odkładanie środków na własne konto oszczędnościowe. Nie jest to wydatek
              konsumpcyjny ani nowy przychód – nie wpływa na realne wydatki ani realne przychody.
            </p>
          </div>
        </Card>
      )}

      <Card header="Cele oszczędnościowe (ręczne)" className="border-[#22c55e]/50">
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
