import { useState, useCallback } from "react";
import { useData } from "../../data/DataContext";
import { formatDatePL } from "../../utils/format";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import Modal from "../../components/ui/Modal";
import Badge from "../../components/ui/Badge";

const TYPES = ["Zakup i gwarancja", "Sprzęt AGD", "Sprzęt RTV", "Dokumenty domowe", "Dokumenty samochodowe", "Dokumenty rodzinne", "Dokumenty medyczne", "Inne"];

export default function GwarancjePage() {
  const { documents, addRecord, updateRecord, removeRecord } = useData();

  const [open, setOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", type: "Inne", date: "", warrantyEnd: "", description: "" });

  const expiringSoon = documents.filter((d) =>
    d.warrantyEnd && new Date(d.warrantyEnd) < new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
  ).length;

  const handleSave = useCallback(() => {
    if (!form.name || !form.date) return alert("Wypełnij nazwę i datę");
    const entry = {
      name: form.name,
      type: form.type,
      date: form.date,
      warrantyEnd: form.warrantyEnd,
      description: form.description,
    };
    if (editingId) {
      updateRecord("documents", editingId, entry).then(() => {
        setOpen(false);
        setEditingId(null);
      });
    } else {
      addRecord("documents", entry).then(() => setOpen(false));
    }
  }, [form, editingId, addRecord, updateRecord]);

  const handleEdit = (d: any) => {
    setForm({ name: d.name, type: d.type, date: d.date, warrantyEnd: d.warrantyEnd || "", description: d.description || "" });
    setEditingId(d.id);
    setOpen(true);
  };

  const handleDelete = (id: string) => {
    setDeletingId(id);
    setDeleteOpen(true);
  };

  const confirmDelete = useCallback(() => {
    if (!deletingId) return;
    removeRecord("documents", deletingId).then(() => {
      setDeleteOpen(false);
      setDeletingId(null);
    });
  }, [deletingId, removeRecord]);

  const expired = documents.filter((d) => d.warrantyEnd && new Date(d.warrantyEnd) < new Date());

  return (
    <div className="space-y-lg flex-col gap-lg">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-md">
        <div>
          <h2 className="font-head font-black text-2xl text-primary">Gwarancje</h2>
          <p className="text-muted text-sm">Ewidencja gwarancji i dokumentów zakupu</p>
        </div>
        <div className="flex gap-xs">
          <Button variant="primary" onClick={() => { setForm({ name: "", type: "Inne", date: "", warrantyEnd: "", description: "" }); setEditingId(null); setOpen(true); }}>
            + Dodaj gwarancję
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-md">
        <div className="bg-card rounded-xl border border-color shadow-card p-md">
          <div className="text-xs font-bold text-muted uppercase">Wszystkie</div>
          <div className="text-2xl font-black text-primary">{documents.length}</div>
        </div>
        <div className="bg-card rounded-xl border border-color shadow-card p-md">
          <div className="text-xs font-bold text-muted uppercase">Kończą się wkrótce</div>
          <div className={`text-2xl font-bold ${expiringSoon > 0 ? "text-error" : "text-success"}`}>{expiringSoon}</div>
        </div>
        <div className="bg-card rounded-xl border border-color shadow-card p-md">
          <div className="text-xs font-bold text-muted uppercase">Wygasłe</div>
          <div className="text-2xl font-bold text-[#991B1B]">{expired.length}</div>
        </div>
        <div className="bg-card rounded-xl border border-color shadow-card p-md">
          <div className="text-xs font-bold text-muted uppercase">Aktywne</div>
          <div className="text-2xl font-black text-[#065F46]">{documents.length - expired.length}</div>
        </div>
      </div>

      <div className="bg-card rounded-xl border border-color shadow-card overflow-hidden">
        <div className="p-md">
          {documents.length ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-md">
              {documents.map((d) => {
                const isExpired = d.warrantyEnd && new Date(d.warrantyEnd) < new Date();
                const isExpiring = d.warrantyEnd && new Date(d.warrantyEnd) < new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) && !isExpired;
                return (
                  <div key={d.id} className={`p-md rounded-lg border border-color shadow-card bg-[#f8fafc] ${isExpired ? "border-error/30" : ""}`}>
                    <div className="flex items-center justify-between mb-sm">
                      <div className="font-head font-bold text-sm text-primary">{d.name}</div>
                      <Badge variant={isExpired ? "danger" : isExpiring ? "warning" : "default"}>{d.type}</Badge>
                    </div>
                    <div className="text-xs text-muted font-bold mb-xs">Wystawiono: {formatDatePL(d.date)}</div>
                    {d.warrantyEnd && (
                      <div className={`text-xs font-bold mb-xs ${isExpired ? "text-error" : isExpiring ? "text-warning" : "text-success"}`}>
                        {isExpired ? "Wygasła" : isExpiring ? "Kończy się wkrótce" : "Aktywna"} • Gwarancja do: {formatDatePL(d.warrantyEnd)}
                      </div>
                    )}
                    {d.description && <div className="text-xs text-muted mb-sm">{d.description}</div>}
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
              <div className="text-muted text-sm">Brak zapisanych gwarancji</div>
            </div>
          )}
        </div>
      </div>

      <Modal
        isOpen={open}
        onClose={() => setOpen(false)}
        title={editingId ? "Edytuj gwarancję" : "Nowa gwarancja"}
      >
        <div className="space-y-4">
          <Input
            label="Nazwa dokumentu / gwarancji"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className="w-full field-select">
              {TYPES.map((t) => (<option key={t} value={t}>{t}</option>))}
            </select>
            <Input label="Data wystawienia" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            <Input label="Koniec gwarancji" type="date" value={form.warrantyEnd} onChange={(e) => setForm({ ...form, warrantyEnd: e.target.value })} />
          </div>
          <Input label="Opis" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={3} />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Anuluj
            </Button>
            <Button variant="primary" onClick={handleSave}>
              {editingId ? "Zapisz zmiany" : "Zapisz gwarancję"}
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
          <p className="text-sm">Czy na pewno chcesz usunąć tę gwarancję?</p>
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