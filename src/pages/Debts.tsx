import { useState, useCallback, useMemo } from "react";
import { useData } from "@/data/DataContext";
import { formatPLN, formatDatePL } from "@/utils/format";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { FileUpload } from "@/components/ui/FileUpload";
import { dbService } from "@/services/database";
import { Plus, MinusCircle, Clock, CreditCard, FileText, ChevronRight } from "lucide-react";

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
  name: "";
  creditor: "";
  totalAmount: 0;
  remainingAmount: 0;
  startDate: "";
  plannedEndDate: "";
  description: "";
  installments: Installment[];
};

export default function Debts() {
  const { debts, addRecord, updateRecord, removeRecord } = useData();
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [viewId, setViewId] = useState<string | null>(null);
  const [form, setForm] = useState<DebtForm>({ name: "", creditor: "", totalAmount: 0, remainingAmount: 0, startDate: "", plannedEndDate: "", description: "", installments: [] });
  const [preparedFile, setPreparedFile] = useState<{ file: File; dataUrl: string } | null>(null);
  const [payAmount, setPayAmount] = useState(0);
  const [payDate, setPayDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [payDesc, setPayDesc] = useState("");
  const [payPrepared, setPayPrepared] = useState<{ file: File; dataUrl: string } | null>(null);

  const totalDebt = debts.reduce((a, d) => a + d.remainingAmount, 0);
  const totalOriginal = debts.reduce((a, d) => a + d.totalAmount, 0);
  const overallPct = totalOriginal > 0 ? Math.round(((totalOriginal - totalDebt) / totalOriginal) * 100) : 0;

  const handleSave = useCallback(async () => {
    const missing: string[] = [];
    if (!form.name) missing.push("nazwę");
    if (!form.totalAmount) missing.push("kwotę całkowitą");
    if (missing.length) return alert("Uzupełnij wymagane pola: " + missing.join(", ") + ".");

    let fileId = "";
    let fileName = "";
    let fileType = "";
    let fileSize = 0;

    if (preparedFile) {
      try {
        const newFileId = Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
        await dbService.setFile(newFileId, preparedFile.file.name, preparedFile.file.type, preparedFile.file.size, preparedFile.dataUrl);
        fileId = newFileId;
        fileName = preparedFile.file.name;
        fileType = preparedFile.file.type;
        fileSize = preparedFile.file.size;
      } catch (err) {
        alert("Nie udało się załączyć pliku, ale dług zostanie zapisany bez załącznika: " + (err as Error).message);
              }
    }

    const entry: any = {
      name: form.name,
      creditor: form.creditor,
      totalAmount: form.totalAmount,
      remainingAmount: form.remainingAmount,
      startDate: form.startDate,
      plannedEndDate: form.plannedEndDate,
      description: form.description,
      fileId,
      fileName,
      fileType,
      fileSize,
      payments: [],
      installments: form.installments.map(inst => ({ ...inst, id: inst.id || Date.now().toString(36) + Math.random().toString(36).slice(2, 9) })),
    };

    addRecord("debts", entry).then(() => setOpen(false)).catch(() => alert("Błęd zapisu dłgu"));
  }, [form, preparedFile]);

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
    if (!payAmount || !payDate) return alert("Wypełnij kwotł i datę wpłaty");

    await handleManualPayment(viewId!, payAmount, payDate, payDesc, payPrepared?.file, payPrepared?.dataUrl);

    setPayAmount(0);
    setPayDate(new Date().toISOString().slice(0, 10));
    setPayDesc("");
    setPayPrepared(null);
  };
  const handleAddInstallment = () => {
    const nextNumber = (form.installments.length > 0 ? Math.max(...form.installments.map(i => i.number)) : 0) + 1;
    const newInst: Installment = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 9),
      number: nextNumber,
      amount: 0,
      dueDate: "",
      status: "oczekuje",
    };
    setForm({ ...form, installments: [...form.installments, newInst] });
  };

  const handleUpdateInstallment = (index: number, field: keyof Installment, value: any) => {
    const newInstallments = [...form.installments];
    newInstallments[index] = { ...newInstallments[index], [field]: value };
    setForm({ ...form, installments: newInstallments });
  };

  const handleRemoveInstallment = (index: number) => {
    const newInstallments = form.installments.filter((_, i) => i !== index);
    setForm({ ...form, installments: newInstallments });
  };

  const handleGenerateInstallments = () => {
    if (!form.totalAmount || !form.plannedEndDate || !form.startDate) {
      alert("Wypełnij kwotę, datę rozpoczęcia i planowaną datę spłaty");
      return;
    }
    const start = new Date(form.startDate);
    const end = new Date(form.plannedEndDate);
    const monthsDiff = (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth());
    if (monthsDiff <= 0) {
      alert("Planowana data spłaty musi być późniejsza niż data rozpoczęcia");
      return;
    }
    const installmentAmount = Math.round((form.totalAmount / monthsDiff) * 100) / 100;
    const newInstallments: Installment[] = [];
    for (let i = 1; i <= monthsDiff; i++) {
      const dueDate = new Date(start.getFullYear(), start.getMonth() + i, start.getDate());
      newInstallments.push({
        id: Date.now().toString(36) + Math.random().toString(36).slice(2, 9) + i,
        number: i,
        amount: installmentAmount,
        dueDate: dueDate.toISOString().slice(0, 10),
        status: "oczekuje",
      });
    }
    setForm({ ...form, installments: newInstallments });
  };

  const handleDelete = (id: string) => {
    if (!confirm("Na pewno usunąć dług?")) return;
    removeRecord("debts", id).catch(() => {});
  };

  const handleMarkPaid = (debtId: string, installmentId: string, amount: number) => {
    const debt = debts.find(d => d.id === debtId);
    if (!debt) return;

    const instIndex = debt.installments?.findIndex(i => i.id === installmentId);
    if (instIndex === undefined || instIndex === -1) return;

    const inst = debt.installments[instIndex];
    if (inst.status === "zapłacona") return;

    const newRemaining = Math.max(debt.remainingAmount - amount, 0);
    const newInstallments = [...debt.installments];
    newInstallments[instIndex] = { ...inst, status: "zapłacona", paidDate: new Date().toISOString() };

    const newPayment = { amount, date: new Date().toISOString(), id: Date.now().toString(36) };

    updateRecord("debts", debtId, {
      remainingAmount: newRemaining,
      installments: newInstallments,
      payments: [...(debt.payments || []), newPayment],
    }).catch(() => alert("Błąd aktualizacji spłaty"));
  };

  const handleMarkUnpaid = (debtId: string, installmentId: string, amount: number) => {
    const debt = debts.find(d => d.id === debtId);
    if (!debt) return;

    const instIndex = debt.installments?.findIndex(i => i.id === installmentId);
    if (instIndex === undefined || instIndex === -1) return;

    const inst = debt.installments[instIndex];
    if (inst.status !== "zapłacona") return;

    const newRemaining = Math.min(debt.remainingAmount + amount, debt.totalAmount);
    const newInstallments = [...debt.installments];
    newInstallments[instIndex] = { ...inst, status: "oczekuje", paidDate: undefined };

    const newPayments = (debt.payments || []).filter(p => !(p.id === inst.id && p.amount === amount));

    updateRecord("debts", debtId, {
      remainingAmount: newRemaining,
      installments: newInstallments,
      payments: newPayments,
    }).catch(() => alert("Błąd aktualizacji spłaty"));
  };

  const handleManualPayment = async (debtId: string, amount: number, date: string, description: string, file?: File, dataUrl?: string) => {
    const debt = debts.find(d => d.id === debtId);
    if (!debt) return;

    let fileId = "";
    let fileName = "";
    let fileType = "";
    let fileSize = 0;

    if (file && dataUrl) {
      try {
        const newFileId = Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
        await dbService.setFile(newFileId, file.name, file.type, file.size, dataUrl);
        fileId = newFileId;
        fileName = file.name;
        fileType = file.type;
        fileSize = file.size;
      } catch (err) {
        alert("Nie udało się załączyć pliku, ale dług zostanie zapisany bez załącznika: " + (err as Error).message);
      }
    }

    const newRemaining = Math.max(debt.remainingAmount - amount, 0);
    const newPayment = { amount, date, id: Date.now().toString(36) };

    updateRecord("debts", debtId, {
      remainingAmount: newRemaining,
      payments: [...(debt.payments || []), { ...newPayment, fileId, fileName, fileType, fileSize, description }],
    }).catch(() => alert("Błąd zapisu wpłaty"));
  };

  const handleCloseView = () => setViewId(null);

  const allPaid = (d: any) => d.installments && d.installments.length > 0 && d.installments.every((i: any) => i.status === "zapłacona");

  const overdueCount = debts.reduce((acc, d) => {
    const overdue = d.installments?.filter((i: any) => i.status === "zaległa" || (i.status === "oczekuje" && new Date(i.dueDate) < new Date())).length || 0;
    return acc + overdue;
  }, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-black text-2xl text-[#eaeaea]">Długi</h2>
          <p className="text-[#8a8a8a] text-sm">Zobowiązania, harmonogram spłat, saldo pozostałe</p>
        </div>
        <Button variant="primary" onClick={() => { setForm({ name: "", creditor: "", totalAmount: 0, remainingAmount: 0, startDate: "", plannedEndDate: "", description: "", installments: [] }); setEditingId(null); setOpen(true); }}>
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

      <Card header="Lista zobowiązań">
        <div className="p-4 space-y-4">
          {debts.map(d => {
            const pct = d.totalAmount > 0 ? Math.min(((d.totalAmount - d.remainingAmount) / d.totalAmount) * 100, 100) : 0;
            const isFullyPaid = d.remainingAmount <= 0;
            return (
              <div key={d.id} className="p-4 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e]">
                <div className="flex justify-between mb-2">
                  <div className="flex-1">
                    <div className="font-bold text-[#eaeaea] text-sm">{d.name}</div>
                    <div className="text-xs text-[#8a8a8a]">{d.creditor ? "Wierzyciel: " + d.creditor : "-"}</div>
                  </div>
                  <div className="text-right">
                    <div className={isFullyPaid ? "font-bold text-[#22c55e]" : "font-bold text-[#eaeaea]"}>
                      {isFullyPaid ? "SPŁACONY" : formatPLN(d.remainingAmount)}
                    </div>
                    <div className="text-xs text-[#8a8a8a]">{formatPLN(d.totalAmount)}</div>
                  </div>
                </div>
                <ProgressBar value={pct} label="" color="error" />
                <div className="text-xs text-[#8a8a8a] mt-1">{pct.toFixed(0)}% spłacone · pozostało {formatPLN(d.remainingAmount)}</div>
                <div className="flex gap-2 mt-3">
                  <Button variant="ghost" size="sm" onClick={() => setViewId(d.id)}>Szczegóły</Button>
                  <Button variant="ghost" size="sm" onClick={() => { setForm({ name: d.name, creditor: d.creditor || "", totalAmount: d.totalAmount, remainingAmount: d.remainingAmount, startDate: d.startDate || "", plannedEndDate: d.plannedEndDate || "", description: d.description || "", installments: d.installments || [] }); setPreparedFile(null); setEditingId(d.id); setOpen(true); }}>Edytuj</Button>
                  <Button variant="danger" size="sm" onClick={() => handleDelete(d.id)}>Usuń</Button>
                </div>
                {d.payments && d.payments.length > 0 && (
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

      {viewId && (
        <Modal isOpen={true} onClose={handleCloseView} title="Szczegóły długu">
          <div className="space-y-4">
            {(() => {
              const d = debts.find(x => x.id === viewId);
              if (!d) return <div className="text-center py-8 text-[#8a8a8a]">Ładowanie…</div>;
              const pct = d.totalAmount > 0 ? Math.min(((d.totalAmount - d.remainingAmount) / d.totalAmount) * 100, 100) : 0;
              const isFullyPaid = d.remainingAmount <= 0;
              const nextInstallment = d.installments?.find((i: any) => i.status === "oczekuje") || null;

              return (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div className="rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] p-4">
                      <div className="text-xs font-bold text-[#8a8a8a] uppercase">Nazwa</div>
                      <div className="font-bold text-[#eaeaea]">{d.name}</div>
                    </div>
                    <div className="rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] p-4">
                      <div className="text-xs font-bold text-[#8a8a8a] uppercase">Wierzyciel</div>
                      <div className="font-bold text-[#eaeaea]">{d.creditor || "-"}</div>
                    </div>
                    <div className="rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] p-4">
                      <div className="text-xs font-bold text-[#8a8a8a] uppercase">Kwota początkowa</div>
                      <div className="font-bold text-[#eaeaea]">{formatPLN(d.totalAmount)}</div>
                    </div>
                    <div className="rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] p-4">
                      <div className="text-xs font-bold text-[#8a8a8a] uppercase">Pozostało</div>
                      <div className={isFullyPaid ? "font-bold text-[#22c55e]" : "font-bold text-[#ef4444]"}>{formatPLN(d.remainingAmount)}</div>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div className="rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] p-4">
                      <div className="text-xs font-bold text-[#8a8a8a] uppercase">Spłacono</div>
                      <div className="font-bold text-[#22c55e]">{formatPLN(d.totalAmount - d.remainingAmount)}</div>
                    </div>
                    <div className="rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] p-4">
                      <div className="text-xs font-bold text-[#8a8a8a] uppercase">Postęp</div>
                      <div className="font-bold text-[#eaeaea]">{pct.toFixed(0)}%</div>
                    </div>
                    <div className="rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] p-4">
                      <div className="text-xs font-bold text-[#8a8a8a] uppercase">Data rozpoczęcia</div>
                      <div className="font-bold text-[#eaeaea]">{d.startDate ? formatDatePL(d.startDate) : "-"}</div>
                    </div>
                    <div className="rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] p-4">
                      <div className="text-xs font-bold text-[#8a8a8a] uppercase">Planowana spłata</div>
                      <div className="font-bold text-[#eaeaea]">{d.plannedEndDate ? formatDatePL(d.plannedEndDate) : "-"}</div>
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
                    {d.installments && d.installments.length > 0 ? (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="bg-[#1e1e1e]">
                              <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Rata</th>
                              <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Kwota</th>
                              <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Termin</th>
                              <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Status</th>
                              <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Data spłaty</th>
                              <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Akcja</th>
                            </tr>
                          </thead>
                          <tbody>
                            {d.installments.map((inst: any) => {
                              const isOverdue = inst.status === "oczekuje" && new Date(inst.dueDate) < new Date();
                              const statusColor = inst.status === "zapłacona" ? "text-[#22c55e]" : inst.status === "zaległa" || isOverdue ? "text-[#ef4444]" : "text-[#f59e0b]";
                              return (
                                <tr key={inst.id} className="border-b border-[#2a2a2a]/50 hover:bg-[#1e1e1e]/50">
                                  <td className="px-4 py-3 text-xs text-[#eaeaea] font-bold">#{inst.number}</td>
                                  <td className="px-4 py-3 text-xs text-[#eaeaea]">{formatPLN(inst.amount)}</td>
                                  <td className="px-4 py-3 text-xs text-[#8a8a8a]">{formatDatePL(inst.dueDate)}</td>
                                  <td className="px-4 py-3 text-xs font-bold">{inst.status === "zapłacona" ? <span className={statusColor}>Zapłacona</span> : inst.status === "zaległa" ? <span className={statusColor}>Zaległa</span> : isOverdue ? <span className={statusColor}>Przeterminowana</span> : <span className={statusColor}>Oczekuje</span>}</td>
                                  <td className="px-4 py-3 text-xs text-[#8a8a8a]">{inst.paidDate ? formatDatePL(inst.paidDate) : "-"}</td>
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
                    <h3 className="font-bold text-[#eaeaea] text-sm mb-2">Historia spłat</h3>
                    {d.payments && d.payments.length > 0 ? (
                      <div className="space-y-2">
                        {d.payments.map((p: any) => (
                          <div key={p.id} className="flex justify-between p-2 rounded-lg border border-[#2a2a2a] bg-[#1e1e1e]">
                            <span className="text-xs text-[#eaeaea]">{p.date.slice(0, 10)}</span>
                            <span className="text-xs font-bold text-[#22c55e]">+{formatPLN(p.amount)}</span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-center py-4 text-[#8a8a8a] text-sm">Brak wpłat</div>
                    )}
                  </div>
                  <div className="flex justify-end gap-2">
                    <div className="mt-6">
                      <h3 className="font-bold text-[#eaeaea] text-sm mb-3">Nowła wpłata</h3>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-3">
                        <Input label="Kwota (PLN)" type="number" value={payAmount} onChange={(e) => setPayAmount(parseFloat(e.target.value) || 0)} />
                        <Input label="Data" type="date" value={payDate} onChange={(e) => setPayDate(e.target.value)} />
                      </div>
                      <Input label="Opis (ępcjonalnie)" value={payDesc} onChange={(e) => setPayDesc(e.target.value)} rows={2} />
                      <div className="pt-2">
                        <FileUpload accept="image/*,application/pdf" label="Żałcznik (ępcjonalnie)" onFilePrepared={handlePayFilePrepared} selectedFile={payPrepared ? payPrepared.file : null} onRemove={() => setPayPrepared(null)} />
                      </div>
                      {payPrepared && (
                        <div className="mt-2 p-2 rounded-lg border border-[#2a2a2a] bg-[#1e1e1e] text-xs text-[#8a8a8a]">
                          {payPrepared.file.name} ({(payPrepared.file.size / 1024).toFixed(1)} kB) gotowy do przesśania
                        </div>
                      )}
                      <div className="flex justify-end gap-2 mt-3">
                        <Button variant="ghost" onClick={() => { setPayAmount(0); setPayDate(""); setPayDesc(""); setPayPrepared(null); }}>Anuluj</Button>
                        <Button variant="primary" onClick={savePay}>Zapisz wpłatę</Button>
                      </div>
                    </div>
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
              <Button variant="outline" size="sm" onClick={handleAddInstallment}>+ Rata ręczna</Button>
              <Button variant="outline" size="sm" onClick={handleGenerateInstallments}>Generuj raty miesięczne</Button>
            </div>
            <div className="space-y-2">
              {form.installments.map((inst, index) => (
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
              {form.installments.length === 0 && <div className="text-center py-4 text-[#8a8a8a] text-sm">Brak rat w harmonogramie</div>}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-4">
            <Button variant="ghost" onClick={() => setOpen(false)}>Anuluj</Button>
            <Button variant="primary" onClick={handleSave}>{editingId ? "Zapisz zmiany" : "Dodaj dług"}</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}


