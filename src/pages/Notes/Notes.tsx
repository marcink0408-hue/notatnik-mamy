import { useState, useEffect, useCallback, useRef } from "react";
import { useRealtime } from "../../hooks/useRealtime";
import { useDebounce } from "../../hooks/useDebounce";
import { dbService, type AppNote } from "../../services/database";
import { formatDatePL } from "../../utils/format";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import { useSyncStatus } from "../../hooks/useSyncStatus";
import { useAuth } from "../../hooks/useAuth";

const CATEGORIES = ["Do uporządkowania", "Rodzina", "Zakupy", "Zdrowie", "Dom", "Prace", "Inne"];

export default function NotesPage({ user }: { user: any }) {
  const { status, setStatus, online } = useSyncStatus();
  const { user: authUser } = useAuth();
  const notes = useRealtime<AppNote>("notes");
  const [text, setText] = useState("");
  const [category, setCategory] = useState("Do uporządkowania");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [search, setSearch] = useState("");
  const [todayOnly, setTodayOnly] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const debouncedText = useDebounce(text, 500);
  const recognitionRef = useRef<any>(null);
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState("");

  useEffect(() => {
    if (debouncedText && editingId) {
      dbService.update("notes", editingId, { text: debouncedText, category }).then(() => {
        setStatus("saved");
      }).catch(() => setStatus("error"));
    }
  }, [debouncedText, editingId, category, setStatus]);

  useEffect(() => {
    if (!("webkitSpeechRecognition" in window) && !("SpeechRecognition" in window)) {
      return;
    }
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const rec = new Recognition();
    rec.lang = "pl-PL";
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    rec.onresult = (e: any) => {
      let final = "";
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) final += t;
        else interim += t;
      }
      setTranscript(final || interim);
    };
    rec.onend = () => {
      setListening(false);
      if (transcript.trim()) {
        setText(transcript);
        setTranscript("");
      }
    };
    rec.onerror = (e: any) => {
      setListening(false);
      if (e.error === "not-allowed") alert("Dostęp do mikrofonu został zablokowany.");
      else if (e.error === "no-speech") alert("Nie wykryto mowy.");
      else alert("Błąd rozpoznawania mowy: " + e.error);
    };
    recognitionRef.current = rec;
    return () => {
      rec.stop();
    };
  }, []);

  const toggleSpeech = () => {
    if (!("webkitSpeechRecognition" in window) && !("SpeechRecognition" in window)) {
      alert("Twoja przeglądarka nie obsługuje rozpoznawania mowy. Użyj Chrome lub Edge.");
      return;
    }
    const rec = recognitionRef.current;
    if (listening && rec) {
      rec.stop();
      setListening(false);
      return;
    }
    if (rec) {
      rec.start();
      setListening(true);
    }
  };

  const handleAdd = useCallback(() => {
    if (!text.trim()) return;
    dbService.add("notes", { text: text.trim(), category }).then(() => {
      setText("");
      setStatus("saved");
    }).catch(() => setStatus("error"));
  }, [text, category]);

  const handleEditSave = () => {
    if (!editText.trim() || !editingId) return;
    dbService.update("notes", editingId, { text: editText.trim() }).then(() => {
      setEditingId(null);
      setEditText("");
      setStatus("saved");
    }).catch(() => setStatus("error"));
  };

  const handleDelete = (id: string) => {
    if (!confirm("Na pewno usunąć tę notatkę?")) return;
    dbService.remove("notes", id).then(() => setStatus("saved")).catch(() => setStatus("error"));
  };

  const filtered = notes.data.filter((n) => {
    const matchSearch = search ? n.text.toLowerCase().includes(search.toLowerCase()) : true;
    const matchToday = todayOnly ? new Date(n.createdAt).toDateString() === new Date().toDateString() : true;
    return matchSearch && matchToday;
  });

  const isOnlineBadge = online ? "bg-[#22C55E]" : "bg-[#EF4444]";
  const today = notes.data.filter((n) => new Date(n.createdAt).toDateString() === new Date().toDateString());

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-head font-black text-2xl text-[#5B2C8E]">Notatnik</h2>
          <p className="text-[#8E6BC2] text-sm">Twoje notatki, zapisy i historia</p>
        </div>
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white border border-[#FFD599] shadow-[0_4px_0_#FFD599] text-xs font-head">
          <span className={`w-2 h-2 rounded-full ${isOnlineBadge}`}></span>
          <span>{online ? "Połączono z Firebase" : "Brak połączenia"}</span>
        </div>
      </div>

      <div className="bg-white rounded-2xl border-2 border-[#FFD599] shadow-[0_6px_0_#FFD599] overflow-hidden">
        <div className="p-4 border-b border-[#FFD599]">
          <Button
            variant="primary"
            size="lg"
            onClick={toggleSpeech}
            className={`flex items-center gap-3 w-full justify-center ${listening ? "bg-gradient-to-r from-[#00B894] to-[#00CEC9] shadow-[0_6px_0_#00A385] animate-pulse" : ""}`}
            disabled={!online}
          >
            <span className={`w-3 h-3 rounded-full ${listening ? "bg-[#00B894] animate-pulse" : "bg-[#EF4444]"}`} />
            {listening ? "SŁUCHAM… (pl-PL)" : "MÓW"}
          </Button>
          {listening && <p className="text-xs text-[#065F46] mt-2 font-head text-center">Nagrywanie… mów wyraźnie po polsku.</p>}
          <div className="mt-4 flex gap-3">
            <Input
              label="Treść notatki"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Wpisz notatkę…"
            />
            <Button variant="outline" onClick={handleAdd} disabled={!text.trim() || !online}>
              Dodaj
            </Button>
          </div>
          <div className="mt-3 flex items-center gap-3">
            <label className="text-xs font-head text-[#8E6BC2] cursor-pointer select-none flex items-center gap-2">
              <input
                type="checkbox"
                checked={todayOnly}
                onChange={(e) => setTodayOnly(e.target.checked)}
                className="rounded border-[#FFD599] text-[#5B2C8E] focus:ring-[#5B2C8E]"
              />
              Tylko dzisiaj
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="px-3 py-2 rounded-xl border-2 border-[#FFD599] bg-[#FFF8E1] text-[#5B2C8E] text-xs font-head"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <div className="bg-white rounded-2xl border-2 border-[#FFD599] shadow-[0_6px_0_#FFD599] overflow-hidden">
            <div className="bg-gradient-to-r from-[#FFD93D] to-[#FFE3B3] px-4 py-3 border-b border-[#FFD599]">
              <h3 className="font-head font-black text-[#4A2270] text-sm flex items-center gap-2">
                Historia zapisów ({filtered.length})
              </h3>
            </div>
            <div className="p-4">
              <Input
                label="Szukaj w notatkach"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Szukaj…"
                className="mb-4"
              />
              {filtered.length ? (
                <div className="space-y-2">
                  {filtered.map((n) => (
                    <div
                      key={n.id}
                      className="p-3 rounded-xl border border-[#FFD599]/50 bg-[#FFF8E1]/50 flex items-center justify-between"
                    >
                      <div className="flex-1">
                        <div className="text-xs text-[#8E6BC2] font-head">{formatDatePL(n.createdAt)}</div>
                        <div className="text-[#5B2C8E] font-body text-sm">{n.text}</div>
                        <div className="text-[10px] text-[#C49DD9] font-head mt-1 uppercase">Kategoria: {n.category}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        {editingId === n.id ? (
                          <>
                            <Input
                              value={editText}
                              onChange={(e) => setEditText(e.target.value)}
                              className="w-48 text-xs p-2"
                            />
                            <Button variant="primary" size="sm" onClick={handleEditSave}>Zapisz</Button>
                            <Button variant="ghost" size="sm" onClick={() => { setEditingId(null); setEditText(""); }}>Anuluj</Button>
                          </>
                        ) : (
                          <>
                            <Button variant="ghost" size="sm" onClick={() => { setEditText(n.text); setEditingId(n.id); }}>Edytuj</Button>
                            <Button variant="danger" size="sm" onClick={() => handleDelete(n.id)}>Usuń</Button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-[#8E6BC2] text-sm">
                  Brak notatek spełniających kryteria.
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border-2 border-[#FFD599] shadow-[0_6px_0_#FFD599] overflow-hidden p-4">
          <div className="bg-gradient-to-r from-[#FFD93D] to-[#FFE3B3] px-4 py-3 border-b border-[#FFD599] mb-4">
            <h3 className="font-head font-black text-[#4A2270] text-sm">Dzisiejsze zapisy</h3>
          </div>
          <div className="flex gap-2 mb-3">
            <Button variant="ghost" size="sm" onClick={() => setTodayOnly(true)} className={todayOnly ? "bg-[#5B2C8E] text-white" : ""}>
              Dziś
            </Button>
            <Button variant="primary" size="sm" onClick={() => setTodayOnly(false)}>Wszystkie</Button>
          </div>
          {today.length ? (
            <div className="space-y-2">
              {today.map((n) => (
                <div key={n.id} className="flex items-center gap-2 p-2 rounded-lg border border-[#FFD599]/50 bg-white/50">
                  <span className="w-2 h-2 rounded-full bg-[#5B2C8E]" />
                  <div className="text-xs text-[#5B2C8E] font-body truncate">{n.text}</div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-4 text-[#8E6BC2] text-xs">Brak dzisiejszych notatek.</div>
          )}
        </div>
      </div>
    </div>
  );
}


