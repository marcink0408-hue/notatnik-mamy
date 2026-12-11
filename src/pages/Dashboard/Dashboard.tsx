import { useState, useEffect } from "react";
import { useData } from "../../data/DataContext";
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

export default function Dashboard() {
  const { notes, receipts, documents, media, incomes, syncStatus, isOnline } = useData();

  const recentNotes = notes.slice(0, 5);
  const recentReceipts = receipts.slice(0, 5);
  const expiringDocs = documents.filter((d) => d.warrantyEnd && new Date(d.warrantyEnd) < new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)).slice(0, 5);
  const recentMedia = media.slice(0, 5);
  const statItems = [
    { label: "Notatki", count: notes.length },
    { label: "Paragony", count: receipts.length },
    { label: "Dokumenty", count: documents.length },
    { label: "Rachunki", count: media.length },
    { label: "Przychody", count: incomes.length },
  ];

  return (
    <div className="space-y-lg flex-col gap-lg">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-md">
        <div>
          <h2 className="font-head font-black text-2xl text-primary">Pulpit</h2>
          <p className="text-muted text-sm">Najważniejsze informacje na jeden rzut oka</p>
        </div>
        <div className="flex items-center gap-xs px-sm py-xs rounded-full bg-card border border-color text-xs font-head shadow-card">
          <span className={`w-2 h-2 rounded-full ${isOnline ? "bg-success" : "bg-error"}`}></span>
          <span>{isOnline ? "Połączono z Firebase" : "Brak połączenia"}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-md">
        {statItems.map((s) => (
          <div key={s.label} className="bg-warning/10 rounded-lg border border-color p-md text-center shadow-card">
            <div className="w-10 h-10 rounded-lg bg-card flex items-center justify-center mx-auto mb-sm shadow-card">
              <Icon name={s.label === "Notatki" ? "home" : s.label === "Paragony" ? "receipt" : s.label === "Dokumenty" ? "file" : s.label === "Rachunki" ? "bolt" : "piggy"} />
            </div>
            <div className="text-primary font-head font-bold text-lg">{s.count}</div>
            <div className="text-muted font-head font-semibold text-xs uppercase">{s.label}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-lg">
        <div className="bg-card rounded-xl border border-color shadow-card overflow-hidden">
          <div className="px-md py-sm border-b border-color">
            <h3 className="font-head font-semibold text-sm text-primary flex items-center gap-2">
              <Icon name="home" /> Najnowsze notatki
            </h3>
          </div>
          <div className="p-md">
            {recentNotes.length ? (
              recentNotes.map((n) => (
                <div key={n.id} className="flex items-center gap-sm py-sm border-b border-color/50 last:border-0">
                  <div className="w-8 h-8 rounded-lg bg-card flex items-center justify-center text-primary font-bold text-xs">
                    •
                  </div>
                  <div className="flex-1">
                    <div className="text-xs text-muted font-head">{formatDatePL(n.createdAt)}</div>
                    <div className="text-primary font-body text-sm truncate">{n.text}</div>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-lg text-muted text-sm">Brak notatek</div>
            )}
          </div>
        </div>

        <div className="bg-card rounded-xl border border-color shadow-card overflow-hidden">
          <div className="px-md py-sm border-b border-color">
            <h3 className="font-head font-semibold text-sm text-primary flex items-center gap-2">
              <Icon name="receipt" /> Najnowsze paragony
            </h3>
          </div>
          <div className="p-md">
            {recentReceipts.length ? (
              recentReceipts.map((r) => (
                <div key={r.id} className="flex items-center gap-sm py-sm border-b border-color/50 last:border-0">
                  <div className="w-8 h-8 rounded-lg bg-card flex items-center justify-center text-primary font-bold text-xs">
                    $
                  </div>
                  <div className="flex-1">
                    <div className="text-xs text-muted font-head">{r.store}</div>
                    <div className="flex items-center gap-xs text-primary font-body text-sm">
                      {formatPLN(r.total)} · {formatDatePL(r.date)}
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-lg text-muted text-sm">Brak paragonów</div>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-lg">
        <div className="bg-card rounded-xl border border-color shadow-card overflow-hidden">
          <div className="px-md py-sm border-b border-color">
            <h3 className="font-head font-semibold text-sm text-primary flex items-center gap-2">
              <Icon name="file" /> Gwarancje – kończą się wkrótce
            </h3>
          </div>
          <div className="p-md">
            {expiringDocs.length ? (
              expiringDocs.map((d) => (
                <div key={d.id} className="flex items-center gap-sm py-sm border-b border-color/50 last:border-0">
                  <div className="w-8 h-8 rounded-lg bg-card flex items-center justify-center text-warning font-bold text-xs">
                    ⚠
                  </div>
                  <div className="flex-1">
                    <div className="text-xs text-muted font-head">{d.name}</div>
                    <div className="text-primary font-body text-xs">Gwarancja do: {formatDatePL(d.warrantyEnd!)}</div>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-lg text-muted text-sm">Brak kończących się gwarancji</div>
            )}
          </div>
        </div>

        <div className="bg-card rounded-xl border border-color shadow-card overflow-hidden">
          <div className="px-md py-sm border-b border-color">
            <h3 className="font-head font-semibold text-sm text-primary flex items-center gap-2">
              <Icon name="bolt" /> Media i rachunki
            </h3>
          </div>
          <div className="p-md">
            {recentMedia.length ? (
              recentMedia.map((m) => (
                <div key={m.id} className="flex items-center gap-sm py-sm border-b border-color/50 last:border-0">
                  <div className="w-8 h-8 rounded-lg bg-card flex items-center justify-center text-primary font-bold text-xs">
                    ⚡
                  </div>
                  <div className="flex-1">
                    <div className="text-xs text-muted font-head">{m.type}</div>
                    <div className="flex items-center gap-xs text-primary font-body text-sm">
                      {formatPLN(m.amount)} · {formatDatePL(m.date)}
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-lg text-muted text-sm">Brak rachunków</div>
            )}
          </div>
        </div>
      </div>

      <Assistant />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-md">
        {statItems.slice(0, 3).map((s) => (
          <div key={s.label} className="bg-card rounded-xl border border-color shadow-card p-lg">
            <div className="flex items-center justify-between mb-md">
              <div className="w-10 h-10 rounded-lg bg-sidebar-hover flex items-center justify-center text-primary shadow-card">
                <Icon name={s.label === "Notatki" ? "home" : s.label === "Paragony" ? "receipt" : "file"} />
              </div>
              <div className="text-right">
                <div className="text-primary font-head font-bold text-xl">{s.count}</div>
                <div className="text-muted font-head text-xs uppercase">{s.label}</div>
              </div>
            </div>
            <button className="w-full py-sm rounded-lg border border-color bg-sidebar-hover text-primary font-head font-bold text-sm hover:bg-primary hover:text-white transition-colors">
              Otwórz
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}




