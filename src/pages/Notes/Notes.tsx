import { useState, useCallback, useRef } from "react";
import { useData } from "../../data/DataContext";
import { useDebounce } from "../../hooks/useDebounce";
import { formatDatePL } from "../../utils/format";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";

const CATEGORIES = ["Do uporządkowania", "Rodzina", "Zakupy", "Zdrowie", "Dom", "Prace", "Inne"];

export default function NotesPage() {
  const { notes, addRecord, updateRecord, removeRecord, syncStatus, isOnline } = useData();
  const [text, setText] = useState("");
  const [category, setCategory] = useState("Do uporządkowania");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [search, setSearch] = useState("");
  const [todayOnly, setTodayOnly] = useState(false);
  const debouncedText = useDebounce(text, 500);
  const recognitionRef = useRef<any>(null);
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState("");

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-head font-black text-2xl text-[#673AB7]">Notatnik</h2>
          <p className="text-[#666] text-sm">Twoje notatki, zapisy i historia</p>
        </div>
      </div>
      <div className="bg-white rounded-2xl border border-[#e2e8f0] shadow-sm p-6">
        <div className="p-4 border-b border-[#e2e8f0]">
          <Button variant="primary" size="lg" onClick={() => {}} disabled={!isOnline} className="w-full">
            MÓW
          </Button>
          <Input label="Treść notatki" value={text} onChange={(e) => setText(e.target.value)} placeholder="Wpisz notatkę…" />
          <Button variant="outline" onClick={() => { addRecord("notes", { text, category }); setText(""); }} disabled={!text.trim() || !isOnline}>Dodaj</Button>
        </div>
      </div>
      <div className="bg-white rounded-2xl border border-[#e2e8f0] shadow-sm p-6">
        <div className="p-4">
          {notes.length > 0 ? (
            <div className="space-y-2">
              {notes.map((n) => (
                <div key={n.id} className="p-3 rounded-xl border border-[#e2e8f0]/50 bg-[#f8fafc]/50 flex items-center justify-between">
                  <div className="flex-1">
                    <div className="text-xs text-[#666] font-bold">{formatDatePL(n.createdAt)}</div>
                    <div className="text-[#673AB7] font-bold text-sm truncate">{n.text}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="danger" size="sm" onClick={() => removeRecord("notes", n.id)}>Usuń</Button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-[#666] text-sm">Brak notatek</div>
          )}
        </div>
      </div>
    </div>
  );
}