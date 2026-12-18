import { useState, useCallback } from "react";
import { useData } from "@/data/DataContext";
import { formatPLN } from "@/utils/format";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Card } from "@/components/ui/Card";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { FileUpload } from "@/components/ui/FileUpload";
import { Plus, PiggyBank, MinusCircle } from "lucide-react";

export default function Savings() {
  const { goals, addRecord, updateRecord, removeRecord, setFileRecord } = useData();
  const [open, setOpen] = useState(false);
  const [type, setType] = useState("goal");
  const [form, setForm] = useState({ name: "", target: 0, saved: 0, date: "" });
  const [preparedFile, setPreparedFile] = useState<{ file: File; dataUrl: string } | null>(null);

  const handleFilePrepared = useCallback((file: File, dataUrl: string | null) => {
    if (dataUrl) {
      setPreparedFile({ file, dataUrl });
    } else {
      setPreparedFile(null);
    }
  }, []);


  const totalSaved = goals.reduce((a, g) => a + g.savedAmount, 0);
  const totalTarget = goals.reduce((a, g) => a + g.targetAmount, 0);
  const overallPct = totalTarget > 0 ? Math.round((totalSaved / totalTarget) * 100) : 0;
  const handleSave = useCallback(async () => {
    const missing: string[] = [];
    if (!form.name) missing.push("nazwę");
    if (!form.target) missing.push("kwotę docelową");
    if (missing.length) return alert("Uzupełnij wymagane pola: " + missing.join(", ") + ".");

    let fileId = "";
    let fileName = "";
    let fileType = "";
    let fileSize = 0;

    if (preparedFile) {
      try {
        const newFileId = Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
        await setFileRecord(newFileId, preparedFile.file.name, preparedFile.file.type, preparedFile.file.size, preparedFile.dataUrl);
        fileId = newFileId;
        fileName = preparedFile.file.name;
        fileType = preparedFile.file.type;
        fileSize = preparedFile.file.size;
      } catch (err) {
        alert("Nie udało się załączyć pliku, ale cel zostanie zapisany bez załącznika: " + (err as Error).message);
      }
    }

    const entry = {
      name: form.name,
      targetAmount: form.target,
      savedAmount: form.saved,
      targetDate: form.date,
      fileId,
      fileName,
      fileType,
      fileSize,
    };

    addRecord("goals", entry).then(() => setOpen(false)).catch(() => {});
  }, [form, addRecord, setFileRecord, preparedFile]);
  const handleAddFunds = (id: string, amount: number) => {
    const g = goals.find(x => x.id === id);
    if (g) updateRecord("goals", id, { savedAmount: g.savedAmount + amount }).catch(() => {});
  };

  const handleDelete = (id: string) => {
    if (!confirm("Na pewno usunąć cel?")) return;
    removeRecord("goals", id).catch(() => {});
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-black text-2xl text-[#eaeaea]">Oszczędności</h2>
          <p className="text-[#8a8a8a] text-sm">Cele oszczędnościowe, postęp i zgromadzone środki</p>
        </div>
        <Button variant="primary" onClick={() => { setType("goal"); setForm({ name: "", target: 0, saved: 0, date: "" }); setOpen(true); }}>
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
          {goals.map(g => {
            const pct = g.targetAmount > 0 ? Math.min((g.savedAmount / g.targetAmount) * 100, 100) : 0;
            return (
              <div key={g.id} className="p-4 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e]">
                <div className="flex justify-between mb-2">
                  <div className="font-bold text-[#eaeaea] text-sm">{g.name}</div>
                  <div className="text-xs text-[#8a8a8a]">{formatPLN(g.savedAmount)} / {formatPLN(g.targetAmount)}</div>
                </div>
                <ProgressBar value={pct} label="" color="accent" />
                <div className="text-xs text-[#8a8a8a] mt-1">{pct.toFixed(0)}% · brakuje {formatPLN(g.targetAmount - g.savedAmount)}</div>
                <div className="flex gap-2 mt-3">
                  <Button variant="ghost" size="sm" onClick={() => handleAddFunds(g.id, 50)}>+50 PLN</Button>
                  <Button variant="ghost" size="sm" onClick={() => handleAddFunds(g.id, 100)}>+100 PLN</Button>
                  <Button variant="danger" size="sm" onClick={() => handleDelete(g.id)}>Usuń</Button>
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
          <div className="pt-2">
            <FileUpload accept="image/*,application/pdf" label="Dokument celu (ępcjonalnie)" onFilePrepared={handleFilePrepared} selectedFile={preparedFile ? preparedFile.file : null} onRemove={() => setPreparedFile(null)} />
          </div>
          {preparedFile && (
            <div className="mt-2 p-2 rounded-lg border border-[#2a2a2a] bg-[#1e1e1e] text-xs text-[#8a8a8a]">
              {preparedFile.file.name} ({(preparedFile.file.size / 1024).toFixed(1)} kB) gotowy do przesślania
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>Anuluj</Button>
            <Button variant="primary" onClick={handleSave}>Dodaj cel</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
