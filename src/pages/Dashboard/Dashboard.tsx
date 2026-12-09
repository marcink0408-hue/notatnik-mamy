import { useState, useEffect } from "react";
import { useRealtime } from "../../hooks/useRealtime";
import { useSyncStatus } from "../../hooks/useSyncStatus";
import { type AppNote, type AppReceipt, type AppDocument, type AppMedia, type AppIncome } from "../../services/database";
import { formatPLN, formatDatePL } from "../../utils/format";
import Assistant from "../../features/assistant/Assistant";

function Icon({ name }: { name: string }) {
  const svg: Record<string, string> = {
    home: `<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>`,
    receipt: `<path d="M4 2v20l2-1 5 5 5-5 2 1V2l-5-5-5 5-2-1z"/>`,
    file: `<path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/>`,
    bolt: `<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>`,
    piggy: `<path d="M21 15c0 2-2 4-4 4H9c-2 0-4-2-4-4V5c0-2 2-4 4-4h3c1.1 0 2 .9 2 2v1c0 .3-.1.5-.3.7l-1.2 1.4c-.2.2-.4.3-.7.3H9c-.6 0-1 .4-1 1v3c0 .6.4 1 1 1h5c.6 0 1-.4 1-1V7c0-1.1.9-2 2-2h1c1.1 0 2 .9 2 2v2c0 1.1-.9 2-2 2z"/>`,
  };
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="w-5 h-5"
      dangerouslySetInnerHTML={{ __html: svg[name] || "" }}
    />
  );
}

export default function Dashboard({ user, onLogout }: { user: any; onLogout: () => void }) {
  const { status, online } = useSyncStatus();

  const notes = useRealtime<AppNote>("notes");
  const receipts = useRealtime<AppReceipt>("receipts");
  const documents = useRealtime<AppDocument>("documents");
  const media = useRealtime<AppMedia>("media");
  const income = useRealtime<AppIncome>("income");

  const [syncMessage, setSyncMessage] = useState<string>("Łączenie z Firebase…");

  useEffect(() => {
    if (!online) setSyncMessage("Brak połączenia");
    else if (status === "saving") setSyncMessage("Zapisywanie…");
    else if (status === "saved") setSyncMessage("Zapisano");
    else if (status === "error") setSyncMessage("Błąd synchronizacji");
    else setSyncMessage("Łączenie z Firebase…");
  }, [status, online]);

  const recentNotes = notes.data.slice(0, 5);
  const recentReceipts = receipts.data.slice(0, 5);
  const expiringDocs = documents.data.filter((d) => d.warrantyEnd && new Date(d.warrantyEnd) < new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)).slice(0, 5);
  const recentMedia = media.data.slice(0, 5);
  const statItems = [
    { label: "Notatki", count: notes.data.length },
    { label: "Paragony", count: receipts.data.length },
    { label: "Dokumenty", count: documents.data.length },
    { label: "Rachunki", count: media.data.length },
    { label: "Przychody", count: income.data.length },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-head font-black text-2xl text-[#5B2C8E]">Pulpit</h2>
          <p className="text-[#8E6BC2] text-sm">Najważniejsze informacje na jeden rzut oka</p>
        </div>
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white border border-[#FFD599] shadow-[0_4px_0_#FFD599] text-xs font-head">
          <span className={`w-2 h-2 rounded-full ${online ? "bg-[#22C55E]" : "bg-[#EF4444]"}`}></span>
          <span>{online ? "Połączono z Firebase" : "Brak połączenia"}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
        {statItems.map((s) => (
          <div key={s.label} className="bg-[#FFF8E1] rounded-xl border border-[#FFD599] p-4 shadow-[0_4px_0_#FFD599] text-center">
            <div className="w-10 h-10 rounded-lg bg-white flex items-center justify-center mx-auto mb-2 shadow-[0_4px_0_#FFD599]">
              <Icon name={s.label === "Notatki" ? "home" : s.label === "Paragony" ? "receipt" : s.label === "Dokumenty" ? "file" : s.label === "Rachunki" ? "bolt" : "piggy"} />
            </div>
            <div className="text-[#5B2C8E] font-head font-bold text-lg">{s.count}</div>
            <div className="text-[#8E6BC2] font-head font-semibold text-xs uppercase">{s.label}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border-2 border-[#FFD599] shadow-[0_6px_0_#FFD599] overflow-hidden">
          <div className="bg-gradient-to-r from-[#FFD93D] to-[#FFE3B3] px-4 py-3 border-b border-[#FFD599]">
            <h3 className="font-head font-black text-[#4A2270] text-sm flex items-center gap-2">
              <Icon name="home" /> Najnowsze notatki
            </h3>
          </div>
          <div className="p-4">
            {recentNotes.length ? (
              recentNotes.map((n) => (
                <div key={n.id} className="flex items-center gap-3 py-2 border-b border-[#FFD599]/50 last:border-0">
                  <div className="w-8 h-8 rounded-lg bg-[#E1BEE7] flex items-center justify-center text-[#4A2270] font-bold text-xs">
                    •
                  </div>
                  <div className="flex-1">
                    <div className="text-xs text-[#8E6BC2] font-head">{formatDatePL(n.createdAt)}</div>
                    <div className="text-[#5B2C8E] font-body text-sm truncate">{n.text}</div>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-6 text-[#8E6BC2] text-sm">Brak notatek</div>
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl border-2 border-[#FFD599] shadow-[0_6px_0_#FFD599] overflow-hidden">
          <div className="bg-gradient-to-r from-[#FFD93D] to-[#FFE3B3] px-4 py-3 border-b border-[#FFD599]">
            <h3 className="font-head font-black text-[#4A2270] text-sm flex items-center gap-2">
              <Icon name="receipt" /> Najnowsze paragony
            </h3>
          </div>
          <div className="p-4">
            {recentReceipts.length ? (
              recentReceipts.map((r) => (
                <div key={r.id} className="flex items-center gap-3 py-2 border-b border-[#FFD599]/50 last:border-0">
                  <div className="w-8 h-8 rounded-lg bg-[#FFE3B3] flex items-center justify-center text-[#92400E] font-bold text-xs">
                    $
                  </div>
                  <div className="flex-1">
                    <div className="text-xs text-[#8E6BC2] font-head">{r.store}</div>
                    <div className="flex items-center gap-1 text-[#5B2C8E] font-body text-sm">
                      {formatPLN(r.total)} · {formatDatePL(r.date)}
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-6 text-[#8E6BC2] text-sm">Brak paragonów</div>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border-2 border-[#FFD599] shadow-[0_6px_0_#FFD599] overflow-hidden">
          <div className="bg-gradient-to-r from-[#FFD93D] to-[#FFE3B3] px-4 py-3 border-b border-[#FFD599]">
            <h3 className="font-head font-black text-[#4A2270] text-sm flex items-center gap-2">
              <Icon name="file" /> Gwarancje – kończą się wkrótce
            </h3>
          </div>
          <div className="p-4">
            {expiringDocs.length ? (
              expiringDocs.map((d) => (
                <div key={d.id} className="flex items-center gap-3 py-2 border-b border-[#FFD599]/50 last:border-0">
                  <div className="w-8 h-8 rounded-lg bg-[#E3F2FD] flex items-center justify-center text-[#1565C0] font-bold text-xs">
                    ⚠
                  </div>
                  <div className="flex-1">
                    <div className="text-xs text-[#8E6BC2] font-head">{d.name}</div>
                    <div className="text-[#5B2C8E] font-body text-xs">Gwarancja do: {formatDatePL(d.warrantyEnd!)}</div>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-6 text-[#8E6BC2] text-sm">Brak kończących się gwarancji</div>
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl border-2 border-[#FFD599] shadow-[0_6px_0_#FFD599] overflow-hidden">
          <div className="bg-gradient-to-r from-[#FFD93D] to-[#FFE3B3] px-4 py-3 border-b border-[#FFD599]">
            <h3 className="font-head font-black text-[#4A2270] text-sm flex items-center gap-2">
              <Icon name="bolt" /> Media i rachunki
            </h3>
          </div>
          <div className="p-4">
            {recentMedia.length ? (
              recentMedia.map((m) => (
                <div key={m.id} className="flex items-center gap-3 py-2 border-b border-[#FFD599]/50 last:border-0">
                  <div className="w-8 h-8 rounded-lg bg-[#4ECDC4]/20 flex items-center justify-center text-[#064E3B] font-bold text-xs">
                    ⚡
                  </div>
                  <div className="flex-1">
                    <div className="text-xs text-[#8E6BC2] font-head">{m.type}</div>
                    <div className="flex items-center gap-1 text-[#5B2C8E] font-body text-sm">
                      {formatPLN(m.amount)} · {formatDatePL(m.date)}
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-6 text-[#8E6BC2] text-sm">Brak rachunków</div>
            )}
          </div>
        </div>
      </div>

      <Assistant user={user} />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {statItems.slice(0, 3).map((s) => (
          <div key={s.label} className="bg-white rounded-2xl border-2 border-[#FFD599] shadow-[0_6px_0_#FFD599] p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="w-10 h-10 rounded-lg bg-[#FFF8E1] flex items-center justify-center text-[#5B2C8E] shadow-[0_4px_0_#FFD599]">
                <Icon name={s.label === "Notatki" ? "home" : s.label === "Paragony" ? "receipt" : "file"} />
              </div>
              <div className="text-right">
                <div className="text-[#5B2C8E] font-head font-bold text-xl">{s.count}</div>
                <div className="text-[#8E6BC2] font-head text-xs uppercase">{s.label}</div>
              </div>
            </div>
            <button className="w-full py-2 rounded-lg border border-[#FFD599] bg-[#FFF8E1] text-[#5B2C8E] font-head font-bold text-sm hover:bg-[#5B2C8E] hover:text-white transition-colors">
              Otwórz
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}




