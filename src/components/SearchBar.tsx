// Notatnik Mamy – Wyszukiwarka globalna (components/SearchBar.tsx).
// Jedno pole w nagłówku, skrót "/", przeszukuje wszystkie typy rekordów.

import { useState, useEffect, useCallback } from "react";
import { useStore } from "@/lib/store";
import { buildIndex, searchIndex, type SearchResult } from "@/lib/search";
import { Search, X } from "lucide-react";
import { useNavigate } from "react-router-dom";

export function SearchBar() {
  const { data } = useStore();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState<SearchResult[]>([]);

  useEffect(() => {
    const index = buildIndex({
      transactions: data.transactions,
      documents: data.documents,
      obligations: data.obligations,
      warranties: data.warranties,
      receiptItems: data.receiptItems,
    });
    if (!query) {
      setResults([]);
      return;
    }
    setResults(searchIndex(index, query));
  }, [query, data]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "/") {
        e.preventDefault();
        setOpen(true);
      }
      if (e.key === "Escape") setOpen(false);
      if (e.key === "Enter" && results.length > 0) {
        navigate(`/${results[0].typ === "transakcja" ? "wydatki" : results[0].typ === "dokument" ? "paragony" : results[0].typ === "obligation" ? "dlugi" : "analiza"}`);
        setOpen(false);
      }
    },
    [results, navigate]
  );

  useEffect(() => {
    const onWindowKeyDown = (e: KeyboardEvent) => {
      if (e.key === "/" && !(e.target as HTMLElement | null)?.tagName?.match(/input|textarea/i)) {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onWindowKeyDown);
    return () => window.removeEventListener("keydown", onWindowKeyDown);
  }, []);

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(true)}
        className="text-[#8a8a8a] hover:text-white transition-colors"
        title="Wyszukaj globalnie (/)"
      >
        <Search size={18} />
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-80 bg-[#141414] border border-[#2a2a2a] rounded-xl shadow-2xl z-50">
          <div className="p-3 border-b border-[#2a2a2a]">
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Szukaj produktów, sklepów, rachunków…"
              className="w-full bg-transparent text-[#eaeaea] text-sm placeholder-[#8a8a8a] outline-none"
            />
            <button onClick={() => setOpen(false)} className="text-[#8a8a8a] hover:text-white">
              <X size={18} />
            </button>
          </div>
          <div className="max-h-96 overflow-y-auto">
            {results.length > 0 ? (
              results.slice(0, 10).map((r) => (
                <div
                  key={r.id}
                  onClick={() => {
                    navigate("/");
                    setOpen(false);
                  }}
                  className="px-3 py-2 text-sm hover:bg-[#1e1e1e] cursor-pointer border-b border-[#2a2a2a]/50 last:border-0"
                >
                  <div className="font-bold text-[#eaeaea]">{r.nazwa}</div>
                  <div className="text-[10px] text-[#8a8a8a]">
                    {r.typ} · {r.kwota != null ? `${r.kwota.toFixed(2)} PLN` : "-"} · {r.data || "-"}
                  </div>
                </div>
              ))
            ) : (
              <div className="px-3 py-3 text-xs text-[#8a8a8a]">Brak wyników</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}