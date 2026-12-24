// Notatnik Mamy – Reguły i słownik kontrahentów
// Reguły i kontrahenci są odczytywane bezpośrednio z Firebase (notatnik_mamy/bank_data),
// gdzie są dostarczane przez ZESTAWIENIA. ZESTAWIENIA pozostaje źródłem prawdy.
// NOTATNIK MAMY nie nadpisuje reguł ZESTAWIENIA własnymi uproszczonymi regułami.
import { useState, useEffect, useMemo } from "react";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { formatPLN } from "@/utils/format";
import { FileText, Download, Plus, Trash2, RefreshCw } from "lucide-react";
import {
  subscribeBankRules,
  subscribeBankContractors,
  getBankRules,
  getBankContractors,
} from "@/lib/bankData";
import type { PatternRule, ContractorEntry } from "@/lib/bankTypes";

const CATEGORIES = [
  "Wypłata", "Smart Saver", "Transfer własny", "Transfer rodzinny", "Transfer bankowy",
  "Spłata karty", "Inwestycje (XTB)", "Emerytura", "Zakupy online", "Zakupy spożywcze",
  "Drogeria / Zdrowie", "Transport", "Jedzenie na mieście", "Dom / Ubrania / Zwierzęta",
  "RTV / AGD / Elektryka", "Opłaty / Prawo", "Gotówka", "Media / Abonament", "Czynsz / Gmina",
  "Zwierzęta", "Używki", "Instytucje / transport", "Pozostałe", "Inne", "Do weryfikacji",
];

interface PermanentRuleEntry {
  key: string;
  source: string;
  value: string;
}

export default function BankReguly() {
  const [tab, setTab] = useState<"rules" | "contractors">("rules");
  const [loading, setLoading] = useState(true);
  const [permRules, setPermRules] = useState<PermanentRuleEntry[]>([]);
  const [patternRules, setPatternRules] = useState<PatternRule[]>([]);
  const [contractors, setContractors] = useState<ContractorEntry[]>([]);
  const [localRules, setLocalRules] = useState<{ pattern: string; category: string }[]>([]);
  const [newPattern, setNewPattern] = useState("");
  const [newCat, setNewCat] = useState("Zakupy spożywcze");

  useEffect(() => {
    setLoading(true);
    const unsubs: (() => void)[] = [];

    const load = async () => {
      try {
        const [rulesRes, contractorsRes] = await Promise.all([getBankRules(), getBankContractors()]);
        const permanent: PermanentRuleEntry[] = [];
        if (rulesRes?.permanent) {
          Object.values(rulesRes.permanent).forEach((entry: any) => {
            if (entry && entry.key && entry.value) permanent.push({ key: entry.key, source: entry.source || "PERMANENT_RULES", value: entry.value });
          });
        }
        setPermRules(permanent);
        // Firebase zwraca obiekt (klucze = ID), nie tablicę – normalizuj do tablicy
        const rawPattern = rulesRes?.pattern;
        const patternArray: PatternRule[] = rawPattern
          ? Object.values(rawPattern).filter((r: any) => r && r.cat && r.patterns)
          : [];
        setPatternRules(patternArray);
        setContractors(Object.values(contractorsRes ?? {}) as ContractorEntry[]);
      } catch (e) {
        console.error("[BankReguly] Błąd odczytu reguł z Firebase:", e);
      } finally {
        setLoading(false);
      }
    };

    unsubs.push(subscribeBankRules((rules) => {
      if (!rules) return;
      const permanent: PermanentRuleEntry[] = [];
      if (rules.permanent) {
        Object.values(rules.permanent).forEach((entry: any) => {
          if (entry && entry.key && entry.value) permanent.push({ key: entry.key, source: entry.source || "PERMANENT_RULES", value: entry.value });
        });
      }
      setPermRules(permanent);
      // Firebase zwraca obiekt (klucze = ID), nie tablicę – normalizuj do tablicy
      const rawPattern = rules.pattern;
      const patternArray: PatternRule[] = rawPattern
        ? Object.values(rawPattern).filter((r: any) => r && r.cat && r.patterns)
        : [];
      setPatternRules(patternArray);
    }));
    unsubs.push(subscribeBankContractors((c) => {
      if (c) setContractors(Object.values(c) as ContractorEntry[]);
    }));

    load();

    return () => unsubs.forEach((u) => u());
  }, []);

  const rulesForDisplay = useMemo(() => {
    const zesty: { pattern: string; category: string; source: string }[] = [
      ...permRules.map((r) => ({ pattern: r.key, category: r.value, source: "zesty" })),
      ...(Array.isArray(patternRules) ? patternRules.flatMap((r) => {
        const patterns = Array.isArray(r.patterns) ? r.patterns : [];
        return patterns.map((p) => ({ pattern: p, category: r.cat, source: "zesty" }));
      }) : []),
    ];
    const local = Array.isArray(localRules) ? localRules.map((r) => ({ pattern: r.pattern, category: r.category, source: "user" as const })) : [];
    return [...zesty, ...local];
  }, [permRules, patternRules, localRules]);

  const addRule = () => {
    if (!newPattern.trim()) return;
    setLocalRules([...localRules, { pattern: newPattern.trim(), category: newCat }]);
    setNewPattern("");
  };

  const removeRule = (id: number) => {
    setLocalRules(localRules.filter((_, i) => i !== id));
  };

  const contractorRows = useMemo(() => {
    return (contractors || []).map((c) => ({
      name: c.name,
      category: (c as any).category || (c as any).categories?.[0] || "Pozostałe",
      count: (c as any).count ?? 0,
      sum: (c as any).sum ?? 0,
    }));
  }, [contractors]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-black text-2xl text-[#eaeaea]">Reguły i słownik kontrahentów</h2>
          <p className="text-[#8a8a8a] text-sm">
            Reguły i kontrahenci są odczytywane z Firebase (ZESTAWIENIA → notatnik_mamy/bank_data).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={loading ? "default" : "secondary"} className="text-[10px]">
            {loading ? "Ładowanie z Firebase…" : "Połączono z Firebase"}
          </Badge>
          <Button variant="ghost" size="sm" onClick={() => window.location.reload()} disabled={loading}>
            <RefreshCw size={14} /> Odśwież
          </Button>
        </div>
      </div>

      <div className="flex gap-3 mb-4">
        <button
          onClick={() => setTab("rules")}
          className={`px-4 py-2 rounded-lg font-bold transition ${tab === "rules" ? "bg-[#e61e1e] text-white" : "text-[#8a8a8a] hover:text-white hover:bg-[#1e1e1e]"}`}
        >
          Reguły klasyfikacji
        </button>
        <button
          onClick={() => setTab("contractors")}
          className={`px-4 py-2 rounded-lg font-bold transition ${tab === "contractors" ? "bg-[#e61e1e] text-white" : "text-[#8a8a8a] hover:text-white hover:bg-[#1e1e1e]"}`}
        >
          Słownik kontrahentów
        </button>
      </div>
      {tab === "rules" ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <Card header="Reguły klasyfikacji kontrahentów (źródło: ZESTAWIENIA → Firebase)">
              <div className="p-4">
                <div className="mb-4">
                  <p className="text-[11px] text-[#8a8a8a] mb-2">
                    Reguły poniżej pochodzą z ZESTAWIENIA (Firebase) i nie mogą być edytowane ani
                    nadpisywane z poziomu NOTATNIK MAMY. Reguły użytkownika (dodane lokalnie) są
                    widoczne na liście, ale nie modyfikują bazy ZESTAWIENIA.
                  </p>
                </div>
                <div className="flex gap-2 mb-4">
                  <Input
                    label="Nazwa kontrahenta (wzorzec – reguła użytkownika)"
                    value={newPattern}
                    onChange={(e) => setNewPattern(e.target.value)}
                    placeholder="np. ALLEGRO, NOVIA, ZABKA"
                    className="flex-1"
                  />
                  <select
                    value={newCat}
                    onChange={(e) => setNewCat(e.target.value)}
                    className="w-full px-4 py-3 rounded-lg border border-[#2a2a2a] bg-[#0f172a] text-[#eaeaea]"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                  <Button variant="primary" onClick={addRule} size="sm">
                    <Plus size={16} className="mr-1" /> Dodaj (użytkownik)
                  </Button>
                </div>

                {rulesForDisplay.length ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="bg-[#1e1e1e]">
                          <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Wzorzec / kontrahent</th>
                          <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Kategoria</th>
                          <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Źródło</th>
                          <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a] text-right">Akcje</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rulesForDisplay.map((r, i) => (
                          <tr key={i} className={"border-b border-[#2a2a2a]/50 hover:bg-[#1e1e1e]/50 " + (r.source === "zesty" ? "bg-[#0f172a]/30" : "")}>
                            <td className="px-4 py-2 text-xs text-[#eaeaea]">{r.pattern}</td>
                            <td className="px-4 py-2 text-xs text-[#eaeaea]">{r.category}</td>
                            <td className="px-4 py-2 text-xs">
                              <span className={"px-2 py-0.5 rounded text-[10px] font-bold " + (r.source === "zesty" ? "text-[#38bdf8] bg-[#1e1e1e]/40 border border-[#38bdf8]/30" : "text-[#f59e0b] bg-[#3a2a1f]/40 border border-[#f59e0b]/30")}>
                                {r.source === "zesty" ? "ZESTAWIENIA" : "Użytkownik"}
                              </span>
                            </td>
                            <td className="px-4 py-2 text-xs text-right">
                              {r.source === "user" && (
                                <Button variant="ghost" size="sm" onClick={() => removeRule(i)}>
                                  <Trash2 size={16} />
                                </Button>
                              )}
                              {r.source === "zesty" && <span className="text-[10px] text-[#8a8a8a]">tylko do wglądu</span>}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <EmptyState icon={<FileText size={32} strokeWidth={2} />} title="Brak reguł" description="Nie wczytano reguł z Firebase." />
                )}
              </div>
            </Card>
          </div>

          <div className="space-y-6">
            <Card header="Eksport / import (reguły użytkownika)">
              <div className="p-4 space-y-4">
                <Button variant="outline" onClick={() => {
                  const json = JSON.stringify({ rules: localRules, exportedAt: new Date().toISOString() }, null, 2);
                  const blob = new Blob([json], { type: "application/json" });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = "bank_reguly_uzytkownik.json";
                  a.click();
                }} size="sm" className="w-full">
                  <Download size={16} className="mr-1" /> Eksportuj reguły użytkownika (JSON)
                </Button>
                <Button variant="outline" size="sm" className="w-full">
                  <FileText size={16} className="mr-1" /> Importuj reguły (JSON)
                </Button>
              </div>
            </Card>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <Card header="Słownik kontrahentów (źródło: ZESTAWIENIA → Firebase)">
              <div className="p-4">
                <div className="mb-4">
                  <Input
                    label="Szukaj kontrahenta"
                    placeholder="Wpisz nazwę…"
                    className="w-full"
                  />
                </div>
                {contractorRows.length ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="bg-[#1e1e1e]">
                          <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Nazwa kanoniczna</th>
                          <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Kategoria</th>
                          <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a] text-right">Operacji</th>
                          <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a] text-right">Suma</th>
                          <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a] text-right">Źródło</th>
                        </tr>
                      </thead>
                      <tbody>
                        {contractorRows.map((c) => (
                          <tr key={c.name} className="border-b border-[#2a2a2a]/50 hover:bg-[#1e1e1e]/50">
                            <td className="px-4 py-2 text-xs text-[#eaeaea]">{c.name}</td>
                            <td className="px-4 py-2 text-xs text-[#eaeaea]">{c.category}</td>
                            <td className="px-4 py-2 text-xs text-right">{c.count}</td>
                            <td className="px-4 py-2 text-xs text-right">{formatPLN(c.sum || 0)}</td>
                            <td className="px-4 py-2 text-xs text-right">
                              <span className="text-[10px] text-[#8a8a8a]">ZESTAWIENIA</span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <EmptyState icon={<FileText size={32} strokeWidth={2} />} title="Brak kontrahentów" description="Kontrahenci są wczytywani z Firebase (ZESTAWIENIA)." />
                )}
              </div>
            </Card>
          </div>

          <div className="space-y-6">
            <Card header="Eksport słownika (kopia ZESTAWIENIA)">
              <div className="p-4 space-y-4">
                <Button variant="outline" onClick={() => {
                  const json = JSON.stringify({ contractors: contractorRows, exportedAt: new Date().toISOString() }, null, 2);
                  const blob = new Blob([json], { type: "application/json" });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = "bank_kontrahenci.json";
                  a.click();
                }} size="sm" className="w-full">
                  <Download size={16} className="mr-1" /> Eksportuj słownik (JSON)
                </Button>
                <Button variant="outline" size="sm" className="w-full">
                  <FileText size={16} className="mr-1" /> Importuj słownik (JSON)
                </Button>
                <p className="text-[11px] text-[#8a8a8a] mt-2">
                  Słownik kontrahentów jest odczytywany z Firebase (ZESTAWIENIA). Eksport to tylko kopia podglądu.
                </p>
              </div>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}