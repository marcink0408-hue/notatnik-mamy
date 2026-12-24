// Notatnik Mamy – Długi (pages/Debts.tsx).
// Widok czyta i edytuje wyłącznie przez wspólny magazyn (useStore / @/lib/store).
// Długi to encje Obligation z harmonogramem rat.

import { useState, useCallback, useMemo } from "react";
import { useStore } from "@/lib/store";
import { formatPLN, formatDatePL } from "@/utils/format";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { DeleteConfirm } from "@/components/ui/DeleteConfirm";
import { ChangeLogView } from "@/components/ui/ChangeLogView";
import { Plus, MinusCircle, Clock, CreditCard, FileText, ChevronRight, AlertTriangle, Banknote } from "lucide-react";
import FileUpload from "@/components/ui/FileUpload";
import { isDebtPayment, ekonomicznaKategoria } from "@/lib/bankAggregates";

type Installment = {
  id: string;
  number: number;
  amount: number;
  dueDate: string;
  status: "oczekuje" | "zapłacona" | "zaległa";
  paidDate?: string;
  description?: string;
};

type DebtForm = {
  name: string;
  kwotaRaty: number;
  liczbaRat: number;
  pozostałeRat: number;
  dataKońca: string;
  saldo: number;
  opis: string;
  harmonogram: Installment[];
};

export default function Debts() {
  const { data, bankTransactions, add, update, remove, getChangelogFor } = useStore();
  const obligations = data.obligations || [];
  const bankTx = bankTransactions || [];

  // Spłaty długu rozpoznawane z wyciągu bankowego (kategoria "Spłata karty").
  // Pamiętaj: zakupy wykonane kartą kredytową zostały już wcześniej uwzględnione
  // jako wydatki w wyciągu bankowym – samą spłatę karty NIE zählt się jako nowy wydatek,
  // aby nie führten do podwójnego księgowania.
  const debtPayments = bankTx.filter(isDebtPayment);
  const debtPaymentsTotal = debtPayments.reduce((a, t) => a + Math.abs(t.kwota || 0), 0);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [viewId, setViewId] = useState<string | null>(null);
  const [form, setForm] = useState<DebtForm>({
    name: "",
    kwotaRaty: 0,
    liczbaRat: 0,
    pozostałeRat: 0,
    dataKońca: "",
    saldo: 0,
    opis: "",
    harmonogram: [],
  });
  const [payAmount, setPayAmount] = useState(0);
  const [payDate, setPayDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [payDesc, setPayDesc] = useState("");
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleteName, setDeleteName] = useState("");
  const [logId, setLogId] = useState<string | null>(null);
  const [logTyp, setLogTyp] = useState("");
  const [preparedFile, setPreparedFile] = useState<{ file: File; dataUrl: string | null } | null>(null);
  const [payPrepared, setPayPrepared] = useState<{ file: File; dataUrl: string | null } | null>(null);
  const [open, setOpen] = useState(false);

  const totalDebt = obligations.reduce((a, d) => a + (d.pozostałeRat || d.saldo || 0), 0);
  const totalOriginal = obligations.reduce((a, d) => a + d.saldo, 0);
  const overallPct = totalOriginal > 0 ? Math.round(((totalOriginal - totalDebt) / totalOriginal) * 100) : 0;

  const handleSave = useCallback(async () => {
    const missing: string[] = [];
    if (!form.name) missing.push("nazwę");
    if (!form.kwotaRaty) missing.push("kwotę raty");
    if (!form.liczbaRat) missing.push("liczbę rat");
    if (!form.dataKońca) missing.push("datę końca");
    if (missing.length) return alert("Uzupełnij wymagane pola: " + missing.join(", ") + ".");

    const entry: any = {
      nazwa: form.name,
      typ: "kredyt",
      kwotaRaty: form.kwotaRaty,
      liczbaRat: form.liczbaRat,
      pozostałeRat: form.pozostałeRat,
      dataKońca: form.dataKońca,
      saldo: form.saldo || form.kwotaRaty * form.liczbaRat,
      opis: form.opis,
      harmonogram: form.harmonogram.map((inst) => ({ ...inst, id: inst.id || Date.now().toString(36) + Math.random().toString(36).slice(2, 9) })),
    };

    if (editingId) {
      await update("obligations", editingId, entry);
    } else {
      await add("obligations", entry);
    }
    setOpen(false);
  }, [form, editingId, add, update]);

  const handleFilePrepared = useCallback((file: File, dataUrl: string | null) => {
    if (dataUrl) {
      setPreparedFile({ file, dataUrl });
    } else {
      setPreparedFile(null);
    }
  }, []);

  const handlePayFilePrepared = useCallback((file: File, dataUrl: string | null) => {
    if (dataUrl) {
      setPayPrepared({ file, dataUrl });
    } else {
      setPayPrepared(null);
    }
  }, []);

  const savePay = async () => {
    if (!payAmount || !payDate) return alert("Wypełnij kwotę i datę wpłaty");

    const d = obligations.find((x) => x.id === viewId);
    if (!d) return;

    const newSaldo = Math.max(d.saldo - payAmount, 0);
    const newPozostałeRat = Math.max((d.pozostałeRat || 0) - payAmount, 0);

    await update("obligations", viewId, {
      saldo: newSaldo,
      pozostałeRat: newPozostałeRat,
    });

    setPayAmount(0);
    setPayDate(new Date().toISOString().slice(0, 10));
    setPayDesc("");
    setPayPrepared(null);
  };
  const handleAddInstallment = () => {
    const nextNumber = (form.harmonogram.length > 0 ? Math.max(...form.harmonogram.map((i) => i.number)) : 0) + 1;
    const newInst: Installment = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 9),
      number: nextNumber,
      amount: 0,
      dueDate: "",
      status: "oczekuje",
    };
    setForm({ ...form, harmonogram: [...form.harmonogram, newInst] });
  };

  const handleUpdateInstallment = (index: number, field: keyof Installment, value: any) => {
    const newInstallments = [...form.harmonogram];
    newInstallments[index] = { ...newInstallments[index], [field]: value };
    setForm({ ...form, harmonogram: newInstallments });
  };

  const handleRemoveInstallment = (index: number) => {
    const newInstallments = form.harmonogram.filter((_, i) => i !== index);
    setForm({ ...form, harmonogram: newInstallments });
  };

  const handleGenerateInstallments = () => {
    if (!form.kwotaRaty) {
      alert("Wypełnij kwotę raty");
      return;
    }
    const rata = form.kwotaRaty;
    const liczba = form.liczbaRat || 1;
    const start = new Date();
    const newInstallments: Installment[] = [];
    for (let i = 1; i <= liczba; i++) {
      const dueDate = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i * 30);
      newInstallments.push({
        id: Date.now().toString(36) + Math.random().toString(36).slice(2, 9) + i,
        number: i,
        amount: rata,
        dueDate: dueDate.toISOString().slice(0, 10),
        status: "oczekuje",
      });
    }
    setForm({ ...form, harmonogram: newInstallments, liczbaRat: liczba, pozostałeRat: rata * liczba });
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
    await remove("obligations", deleteId);
    setDeleteId(null);
    setDeleteName("");
  };

  const handleMarkPaid = (debtId: string, installmentId: string, amount: number) => {
    const d = obligations.find((x) => x.id === debtId);
    if (!d) return;

    const instIndex = d.harmonogram?.findIndex((i) => i.id === installmentId);
    if (instIndex === undefined || instIndex === -1) return;

    const inst = d.harmonogram[instIndex];
    if (inst.status === "zapłacona") return;

    const newSaldo = Math.max(d.saldo - amount, 0);
    const newPozostałeRat = Math.max((d.pozostałeRat || 0) - amount, 0);
    const newHarmonogram = [...d.harmonogram];
    newHarmonogram[instIndex] = { ...inst, status: "zapłacona", paidDate: new Date().toISOString() };

    update("obligations", debtId, {
      saldo: newSaldo,
      pozostałeRat: newPozostałeRat,
      harmonogram: newHarmonogram,
    }).catch(() => alert("Błąd aktualizacji spłaty"));
  };

  const handleMarkUnpaid = (debtId: string, installmentId: string, amount: number) => {
    const d = obligations.find((x) => x.id === debtId);
    if (!d) return;

    const instIndex = d.harmonogram?.findIndex((i) => i.id === installmentId);
    if (instIndex === undefined || instIndex === -1) return;

    const inst = d.harmonogram[instIndex];
    if (inst.status !== "zapłacona") return;

    const newSaldo = Math.min(d.saldo + amount, d.saldo);
    const newPozostałeRat = Math.min((d.pozostałeRat || 0) + amount, d.saldo);
    const newHarmonogram = [...d.harmonogram];
    newHarmonogram[instIndex] = { ...inst, status: "oczekuje", paidDate: undefined };

    update("obligations", debtId, {
      saldo: newSaldo,
      pozostałeRat: newPozostałeRat,
      harmonogram: newHarmonogram,
    }).catch(() => alert("Błąd aktualizacji spłaty"));
  };

  const handleManualPayment = async (debtId: string, amount: number, date: string, description: string) => {
    const d = obligations.find((x) => x.id === debtId);
    if (!d) return;

    const newSaldo = Math.max(d.saldo - amount, 0);
    const newPozostałeRat = Math.max((d.pozostałeRat || 0) - amount, 0);

    update("obligations", debtId, {
      saldo: newSaldo,
      pozostałeRat: newPozostałeRat,
    }).catch(() => alert("Błąd zapisu wpłaty"));
  };

  const handleCloseView = () => setViewId(null);

  const allPaid = (d: any) => d.harmonogram && d.harmonogram.length > 0 && d.harmonogram.every((i: any) => i.status === "zapłacona");

  const overdueCount = obligations.reduce((acc, d) => {
    const overdue = d.harmonogram?.filter((i: any) => i.status === "zaległa" || (i.status === "oczekuje" && new Date(i.dueDate) < new Date())).length || 0;
    return acc + overdue;
  }, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-black text-2xl text-[#eaeaea]">Długi</h2>
          <p className="text-[#8a8a8a] text-sm">Zobowiązania, harmonogram spłat, saldo pozostałe</p>
        </div>
        <Button variant="primary" onClick={() => { setForm({ name: "", kwotaRaty: 0, liczbaRat: 0, pozostałeRat: 0, dataKońca: "", saldo: 0, opis: "", harmonogram: [] }); setEditingId(null); setOpen(true); }}>
          <Plus size={20} /> Dług
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-[#2a2a2a] bg-[#141414] p-5 text-center">
          <div className="text-xs font-bold text-[#8a8a8a] uppercase">Zobowiązania</div>
          <div className="text-2xl font-bold text-[#eaeaea]">{obligations.length}</div>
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

      {overdueCount > 0 && (
        <div className="rounded-xl border border-[#ef4444]/30 bg-[#2a1f1f]/30 p-3 mb-2">
          <div className="flex items-center gap-2 text-xs text-[#ef4444] font-bold">
            <span>⚠</span> {overdueCount} rat(y) zaległa(e) – wymagają uwagi
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-[#2a2a2a] bg-[#141414] p-6">
        <ProgressBar value={overallPct} label="Ogólny postęp spłaty" color="error" />
      </div>

      {bankTx.length > 0 && (
        <Card header="Spłaty długu z wyciągu bankowego (ZESTAWIENIA)" className="border-[#ef4444]/50">
          <div className="p-4">
            <div className="flex items-start gap-2 mb-3">
              <AlertTriangle size={16} className="text-[#ef4444] mt-0.5 shrink-0" />
              <div className="text-sm text-[#eaeaea]">
                Spłata karty kredytowej to tylko przesunięcie środków – zakupy wykonane tą kartą
                zostały już wcześniej policzone jako wydatki w wyciągu bankowym. Samą spłatę
                <strong>nie dolicza się do wydatków</strong>, aby uniknąć podwójnego księgowania.
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
              <div className="rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] p-4 text-center">
                <div className="text-xs font-bold text-[#ef4444] uppercase">Spłaty długu (bank)</div>
                <div className="text-2xl font-bold text-[#eaeaea]">{formatPLN(debtPaymentsTotal)}</div>
              </div>
              <div className="rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] p-4 text-center">
                <div className="text-xs font-bold text-[#8a8a8a] uppercase">Liczba operacji</div>
                <div className="text-2xl font-bold text-[#eaeaea]">{debtPayments.length}</div>
              </div>
            </div>
            {debtPayments.length ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-[#1e1e1e]">
                      <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Data</th>
                      <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Kontrahent</th>
                      <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Tytuł</th>
                      <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a] text-right">Kwota</th>
                      <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Źródło</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...debtPayments].sort((a, b) => String(b.data || "").localeCompare(String(a.data || ""))).map((t) => (
                      <tr key={t.id} className="border-b border-[#2a2a2a]/50 hover:bg-[#1e1e1e]/50">
                        <td className="px-4 py-2 text-xs text-[#eaeaea]">{formatDatePL(t.data)}</td>
                        <td className="px-4 py-2 text-xs text-[#eaeaea]">{t.sprzedawca || t.contractorCanon || t.contractor || "-"}</td>
                        <td className="px-4 py-2 text-xs text-[#eaeaea]">{t.opis || t.originalTitle || "-"}</td>
                        <td className="px-4 py-2 text-xs font-bold text-right">-{formatPLN(Math.abs(t.kwota || 0))}</td>
                        <td className="px-4 py-2 text-xs text-[#8a8a8a] truncate max-w-[120px]">{t.bank || "-"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="text-center py-4 text-[#8a8a8a] text-sm">Brak rozpoznanych spłat długu w danych bankowych.</div>
            )}
            <p className="text-[11px] text-[#8a8a8a] mt-3">
              Szczegóły umów, kwoty pierwotne, oprocentowanie i harmonogramy znajdują się w zakładce
              Umowy i kredyty. Dane bankowe uzupełniają jedynie historię spłat.
            </p>
          </div>
        </Card>
      )}

      <Card header="Lista zobowiązań">
        <div className="p-4 space-y-4">
          {obligations.map((d) => {
            const pct = d.saldo > 0 ? Math.min(((d.saldo - (d.pozostałeRat || 0)) / d.saldo) * 100, 100) : 0;
            const isFullyPaid = (d.pozostałeRat || 0) <= 0;
            return (
              <div key={d.id} className="p-4 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e]">
                <div className="flex justify-between mb-2">
                  <div className="flex-1">
                    <div className="font-bold text-[#eaeaea] text-sm">{d.nazwa}</div>
                    <div className="text-xs text-[#8a8a8a]">{d.opis ? "Opis: " + d.opis : "-"}</div>
                  </div>
                  <div className="text-right">
                    <div className={isFullyPaid ? "font-bold text-[#22c55e]" : "font-bold text-[#eaeaea]"}>
                      {isFullyPaid ? "SPŁACONY" : formatPLN(d.pozostałeRat || d.saldo)}
                    </div>
                    <div className="text-xs text-[#8a8a8a]">{formatPLN(d.saldo)}</div>
                  </div>
                </div>
                <ProgressBar value={pct} label="" color="error" />
                <div className="text-xs text-[#8a8a8a] mt-1">{pct.toFixed(0)}% spłacone · pozostało {formatPLN(d.pozostałeRat || d.saldo)}</div>
                <div className="flex gap-2 mt-3">
                  <Button variant="ghost" size="sm" onClick={() => setViewId(d.id)}>Szczegóły</Button>
                  <Button variant="ghost" size="sm" onClick={() => { setForm({ name: d.nazwa, kwotaRaty: d.kwotaRaty, liczbaRat: d.liczbaRat, pozostałeRat: d.pozostałeRat, dataKońca: d.dataKońca, saldo: d.saldo, opis: d.opis, harmonogram: d.harmonogram || [] }); setEditingId(d.id); setOpen(true); }}>Edytuj</Button>
                  <Button variant="danger" size="sm" onClick={() => handleDelete(d.id, d.nazwa)}>Usuń</Button>
                </div>
              </div>
            );
          })}
          {obligations.length === 0 && <div className="text-center py-8 text-[#8a8a8a] text-sm">Brak zobowiązań</div>}
        </div>
      </Card>

      {viewId && (
        <Modal isOpen={true} onClose={handleCloseView} title="Szczegóły długu">
          <div className="space-y-4">
            {(() => {
              const d = obligations.find((x) => x.id === viewId);
              if (!d) return <div className="text-center py-8 text-[#8a8a8a]">Ładowanie…</div>;
              const pct = d.saldo > 0 ? Math.min(((d.saldo - (d.pozostałeRat || 0)) / d.saldo) * 100, 100) : 0;
              const isFullyPaid = (d.pozostałeRat || 0) <= 0;
              const nextInstallment = d.harmonogram?.find((i: any) => i.status === "oczekuje") || null;

              return (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div className="rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] p-4">
                      <div className="text-xs font-bold text-[#8a8a8a] uppercase">Nazwa</div>
                      <div className="font-bold text-[#eaeaea]">{d.nazwa}</div>
                    </div>
                    <div className="rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] p-4">
                      <div className="text-xs font-bold text-[#8a8a8a] uppercase">Kwota początkowa</div>
                      <div className="font-bold text-[#eaeaea]">{formatPLN(d.saldo)}</div>
                    </div>
                    <div className="rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] p-4">
                      <div className="text-xs font-bold text-[#8a8a8a] uppercase">Pozostało</div>
                      <div className={isFullyPaid ? "font-bold text-[#22c55e]" : "font-bold text-[#ef4444]"}>{formatPLN(d.pozostałeRat || d.saldo)}</div>
                    </div>
                    <div className="rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] p-4">
                      <div className="text-xs font-bold text-[#8a8a8a] uppercase">Data końca</div>
                      <div className="font-bold text-[#eaeaea]">{d.dataKońca ? formatDatePL(d.dataKońca) : "-"}</div>
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] p-4 mb-4">
                    <ProgressBar value={pct} label={`Postęp spłaty: ${pct.toFixed(0)}%`} color="error" />
                  </div>
                  <div className="mb-4">
                    <h3 className="font-bold text-[#eaeaea] text-sm mb-2">Następna rata</h3>
                    {nextInstallment ? (
                      <div className="p-3 rounded-xl border border-[#2a2a2a] bg-[#2a1f1f]">
                        <div className="flex justify-between mb-1">
                          <span className="text-xs text-[#8a8a8a]">Rata {nextInstallment.number}</span>
                          <span className="text-xs font-bold text-[#e61e1e]">{formatPLN(nextInstallment.amount)}</span>
                        </div>
                        <div className="text-xs text-[#8a8a8a]">{formatDatePL(nextInstallment.dueDate)}</div>
                      </div>
                    ) : (
                      <div className="text-center py-4 text-[#8a8a8a] text-sm">Brak nadchodzących rat</div>
                    )}
                  </div>
                  <div className="mb-4">
                    <h3 className="font-bold text-[#eaeaea] text-sm mb-2">Harmonogram rat</h3>
                    {d.harmonogram && d.harmonogram.length > 0 ? (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="bg-[#1e1e1e]">
                              <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Rata</th>
                              <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Kwota</th>
                              <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Termin</th>
                              <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Status</th>
                              <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Akcja</th>
                            </tr>
                          </thead>
                          <tbody>
                            {d.harmonogram.map((inst: any) => {
                              const isOverdue = inst.status === "oczekuje" && new Date(inst.dueDate) < new Date();
                              const statusColor = inst.status === "zapłacona" ? "text-[#22c55e]" : inst.status === "zaległa" || isOverdue ? "text-[#ef4444]" : "text-[#f59e0b]";
                              return (
                                <tr key={inst.id} className="border-b border-[#2a2a2a]/50 hover:bg-[#1e1e1e]/50">
                                  <td className="px-4 py-3 text-xs text-[#eaeaea] font-bold">#{inst.number}</td>
                                  <td className="px-4 py-3 text-xs text-[#eaeaea]">{formatPLN(inst.amount)}</td>
                                  <td className="px-4 py-3 text-xs text-[#8a8a8a]">{formatDatePL(inst.dueDate)}</td>
                                  <td className="px-4 py-3 text-xs font-bold">{inst.status === "zapłacona" ? <span className={statusColor}>Zapłacona</span> : inst.status === "zaległa" ? <span className={statusColor}>Zaległa</span> : isOverdue ? <span className={statusColor}>Przeterminowana</span> : <span className={statusColor}>Oczekuje</span>}</td>
                                  <td className="px-4 py-3">
                                    {inst.status === "zapłacona" ? (
                                      <Button variant="ghost" size="sm" onClick={() => handleMarkUnpaid(viewId!, inst.id, inst.amount)}>Cofnij</Button>
                                    ) : (
                                      <Button variant="primary" size="sm" onClick={() => handleMarkPaid(viewId!, inst.id, inst.amount)}>Zapłać</Button>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="text-center py-4 text-[#8a8a8a] text-sm">Brak harmonogramu rat</div>
                    )}
                  </div>
                  <div className="mb-4">
                    <h3 className="font-bold text-[#eaeaea] text-sm mb-2">Wpłata</h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-3">
                      <Input label="Kwota (PLN)" type="number" value={payAmount} onChange={(e) => setPayAmount(parseFloat(e.target.value) || 0)} />
                      <Input label="Data" type="date" value={payDate} onChange={(e) => setPayDate(e.target.value)} />
                    </div>
                    <Input label="Opis (opcjonalnie)" value={payDesc} onChange={(e) => setPayDesc(e.target.value)} rows={2} />
                    <div className="flex justify-end gap-2 mt-3">
                      <Button variant="ghost" onClick={() => { setPayAmount(0); setPayDate(""); setPayDesc(""); }}>Anuluj</Button>
                      <Button variant="primary" onClick={() => { handleManualPayment(viewId!, payAmount, payDate, payDesc); setPayAmount(0); setPayDate(""); setPayDesc(""); }}>Zapisz wpłatę</Button>
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button variant="ghost" onClick={handleCloseView}>Zamknij</Button>
                  </div>
                </>
              );
            })()}
          </div>
        </Modal>
      )}

      <Modal isOpen={open} onClose={() => setOpen(false)} title={editingId ? "Edytuj dług" : "Nowy dług"}>
        <div className="space-y-4 max-h-[80vh] overflow-y-auto">
          <Input label="Nazwa zobowiązania" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <Input label="Wierzyciel" value={form.creditor} onChange={(e) => setForm({ ...form, creditor: e.target.value })} />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input label="Kwota całkowita (PLN)" type="number" value={form.totalAmount} onChange={(e) => setForm({ ...form, totalAmount: parseFloat(e.target.value) || 0 })} />
            <Input label="Pozostało do spłaty (PLN)" type="number" value={form.remainingAmount} onChange={(e) => setForm({ ...form, remainingAmount: parseFloat(e.target.value) || 0 })} />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input label="Data rozpoczęcia spłaty" type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
            <Input label="Planowana data całkowitej spłaty" type="date" value={form.plannedEndDate} onChange={(e) => setForm({ ...form, plannedEndDate: e.target.value })} />
          </div>
          <Input label="Opis" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={3} />

          <div className="pt-2">
          <FileUpload accept="image/*,application/pdf" label="Żałcznik (opcjonalnie)" onFilePrepared={handleFilePrepared} selectedFile={preparedFile ? preparedFile.file : null} onRemove={() => { setPreparedFile(null); }} />
          {preparedFile && (
            <div className="mt-2 p-2 rounded-lg border border-[#2a2a2a] bg-[#1e1e1e] text-xs text-[#8a8a8a]">
              {preparedFile.file.name} ({(preparedFile.file.size / 1024).toFixed(1)} kB) gotowy do przesślania
            </div>
          )}
          </div>

          <div className="mt-6">
            <h3 className="font-bold text-[#eaeaea] text-sm mb-3">Harmonogram spłaty</h3>
            <div className="flex gap-3 mb-4">
              <Button variant="ghost" size="sm" onClick={handleAddInstallment}>+ Rata ręczna</Button>
              <Button variant="ghost" size="sm" onClick={handleGenerateInstallments}>Generuj raty</Button>
            </div>
            <div className="space-y-2">
              {form.harmonogram.map((inst, index) => (
                <div key={inst.id} className="p-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e]">
                  <div className="grid grid-cols-1 md:grid-cols-5 gap-3 mb-2">
                    <div>
                      <label className="text-xs text-[#8a8a8a] block mb-1">Numer raty</label>
                      <Input value={inst.number} onChange={(e) => handleUpdateInstallment(index, "number", parseInt(e.target.value) || 0)} />
                    </div>
                    <div>
                      <label className="text-xs text-[#8a8a8a] block mb-1">Kwota (PLN)</label>
                      <Input type="number" value={inst.amount} onChange={(e) => handleUpdateInstallment(index, "amount", parseFloat(e.target.value) || 0)} />
                    </div>
                    <div>
                      <label className="text-xs text-[#8a8a8a] block mb-1">Termin płatności</label>
                      <Input type="date" value={inst.dueDate} onChange={(e) => handleUpdateInstallment(index, "dueDate", e.target.value)} />
                    </div>
                    <div>
                      <label className="text-xs text-[#8a8a8a] block mb-1">Status</label>
                      <select value={inst.status} onChange={(e) => handleUpdateInstallment(index, "status", e.target.value)} className="w-full px-4 py-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] font-bold outline-none focus:border-[#e61e1e]">
                        <option value="oczekuje">Oczekuje</option>
                        <option value="zapłacona">Zapłacona</option>
                        <option value="zaległa">Zaległa</option>
                      </select>
                    </div>
                    <div className="flex items-end">
                      <Button variant="danger" size="sm" onClick={() => handleRemoveInstallment(index)}>Usuń</Button>
                    </div>
                  </div>
                </div>
              ))}
              {form.harmonogram.length === 0 && <div className="text-center py-4 text-[#8a8a8a] text-sm">Brak rat w harmonogramie</div>}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-4">
            <Button variant="ghost" onClick={() => setOpen(false)}>Anuluj</Button>
            <Button variant="primary" onClick={handleSave}>{editingId ? "Zapisz zmiany" : "Dodaj dług"}</Button>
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

      <ChangeLogView isOpen={!!logId} onClose={() => setLogId(null)} rekordId={logId || ""} _typ="obligation" />
    </div>
  );
}


