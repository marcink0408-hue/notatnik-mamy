// Notatnik Mamy – Zestawienia bankowe (Dashboard z CSV)
import { useState, useCallback, useMemo, useEffect } from "react";
import { useStore } from "@/lib/store";
import {
  formatPLN, formatDatePL, parseDateToISO, esc,
} from "@/utils/format";
import { Card } from "@/components/ui/Card";
import { StatCard } from "@/components/ui/StatCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import {
  FileText, Plus, RefreshCw, Filter, Search, Trash2, PieChart as PieIcon,
  BarChart, Activity, CreditCard, Wallet, AlertCircle, Download, Upload,
} from "lucide-react";
import {
  parseCsvText, classifyBankRow, canonicalContractor, normalizePerson,
  deduplicateTransactions, bankTransactionToTransaction,
  fmtDatePL, formatPLN as formatPLNParser,
} from "@/lib/bankParser";
import { computeBankKPI } from "@/lib/bankAggregates";
import { generateSecureId } from "@/lib/secureId";
import {
  DEFAULT_PERMANENT_RULES, DEFAULT_PATTERN_RULES, DEFAULT_RULES,
} from "@/lib/bankRules";
import {
  getUserBankRules, getUserPatternRules, getPermanentBankRules,
  savePermanentBankRule, removePermanentBankRule,
} from "@/lib/bankDb";

const RULE_CAT_NAMES: Record<number, string> = {
  1: "Bankowość / finanse / płatności",
  2: "Spożywcza / gastronomia",
  3: "Odzież / tekstylia / beauty",
  4: "Zwierzęta",
  5: "Używki",
  6: "Instytucje / transport",
  7: "Pozostałe",
};

export default function BankZestawienia() {
  const { data, bankTransactions, add, update, remove } = useStore();
  const bankTx = bankTransactions || [];

  const [files, setFiles] = useState<string[]>([]);
  const [importSummary, setImportSummary] = useState<{ added: number; skipped: number; errors: number } | null>(null);
  const [catFilter, setCatFilter] = useState<string>("ALL");
  const [conFilter, setConFilter] = useState<string>("ALL");
  const [search, setSearch] = useState<string>("");
  const [permRules, setPermRules] = useState<Record<string, string>>({});
  const [patternRules, setPatternRules] = useState<any[]>([]);
  const [userRules, setUserRules] = useState<Record<string, string>>({});

  useEffect(() => {
    loadRules();
  }, []);

  const loadRules = async () => {
    const [perm, pat] = await Promise.all([
      getPermanentBankRules(),
      getUserPatternRules(),
    ]);
    setPermRules(perm);
    setPatternRules(pat);
    const userPerm = await getUserBankRules();
    const ur: Record<string, string> = {};
    userPerm.forEach((r) => { ur[r.pattern] = r.category; });
    setUserRules(ur);
  };

  const handleImport = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || !fileList.length) return;

    // Istniejące rekordy = suma data.transactions i bankTransactions,
    // każdy z polem signature (signature || sourceSignature)
    const manualTx = data.transactions || [];
    let existing = [...manualTx, ...bankTx].map((t: any) => ({
      ...t,
      signature: t.signature || t.sourceSignature || "",
    }));

    let addedCount = 0;
    let skippedCount = 0;
    let errorCount = 0;
    const fileNames: string[] = [];
    const allNewRows: any[] = [];

    for (const file of Array.from(fileList)) {
      const text = await readFileAsText(file);
      const res = parseCsvText(text, file.name);
      fileNames.push(file.name);

      const classified = res.rows.map((r: any) => {
        const cls = classifyBankRow(
          r.contractorRaw || r.sprzedawca || "",
          r.originalTitle || r.opis || "",
          r.kwota,
          permRules,
          DEFAULT_RULES,
          patternRules,
          userRules
        );
        r.kategoria = cls.finalCategory;
        r.mapped = cls.mapped;
        r.appliedRule = cls.category;
        r.contractorCanon = canonicalContractor(r.contractorRaw || "", r.originalTitle || "");
        r.familyPerson = normalizePerson(r.contractorRaw || "", r.originalTitle || "");
        if (cls.familyPerson && cls.familyPerson !== "Inne osoby i firmy") {
          r.kategoria = "Transfer rodzinny";
          r.familyPerson = cls.familyPerson;
        }
        r.isSmartSaver = cls.isSmartSaver;
        return r;
      });

      // Deduplikuj względem istniejących oraz rekordów z poprzednich plików
      const { newRows, duplicates } = deduplicateTransactions(existing, classified);
      skippedCount += duplicates.length;

      // Dodaj nowe rekordy z tego pliku do existing, żeby nie dublować między plikami
      newRows.forEach((r) => existing.push(r));
      allNewRows.push(...newRows);
    }

    for (const bt of allNewRows) {
      const safeId = await generateSecureId(bt.signature || `${bt.data}-${bt.contractorRaw}-${bt.title}`);
      const tx = bankTransactionToTransaction(bt, safeId);
      try {
        await add("transactions", { ...tx, źródło: "bank" } as any);
        addedCount++;
      } catch (err) {
        console.error("Błąd zapisu transakcji bankowej:", err);
        errorCount++;
      }
    }

    setImportSummary({ added: addedCount, skipped: skippedCount, errors: errorCount });
    setFiles(fileNames);

    // Wyzeruj pole pliku po imporcie
    if (e.target) {
      e.target.value = "";
    }
  }, [bankTx, data.transactions, add, update, remove, permRules, patternRules, userRules]);

  const readFileAsText = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        let buf = e.target?.result as ArrayBuffer;
        let text: string;
        try {
          text = new TextDecoder("utf-8").decode(buf);
        } catch {
          text = String(buf);
        }
        let encodingUsed = "UTF-8";
        if (text.includes("\uFFFD")) {
          text = new TextDecoder("windows-1250").decode(buf);
          encodingUsed = "Windows-1250";
        }
        resolve(text);
      };
      reader.onerror = reject;
      reader.readAsArrayBuffer(file);
    });
  };

  const filtered = useMemo(() => {
    return bankTx.filter((t: any) => {
      const matchCat = catFilter === "ALL" || t.kategoria === catFilter;
      const matchCon = conFilter === "ALL" || (t.contractorCanon || t.sprzedawca) === conFilter;
      const matchSearch = search
        ? ((t.sprzedawca || "") + " " + (t.contractorRaw || "") + " " + (t.opis || "")).toLowerCase().includes(search.toLowerCase())
        : true;
      return matchCat && matchCon && matchSearch;
    });
  }, [bankTx, catFilter, conFilter, search]);

  const kpi = useMemo(() => computeBankKPI(bankTx), [bankTx]);

  const cats = useMemo(() => [...new Set(bankTx.map((t: any) => t.kategoria))].sort(), [bankTx]);
  const cons = useMemo(() => {
    const map = new Map<string, { sum: number; count: number }>();
    bankTx.forEach((t: any) => {
      const key = t.contractorCanon || t.sprzedawca || "Nieznany";
      const cur = map.get(key) || { sum: 0, count: 0 };
      cur.sum += Math.abs(t.kwota);
      cur.count += 1;
      map.set(key, cur);
    });
    return [...map.entries()]
      .sort((a, b) => b[1].sum - a[1].sum)
      .map(([k]) => k);
  }, [bankTx]);

  const months = useMemo(() => {
    const m = [...new Set(bankTx.map((t: any) => t.data.slice(0, 7)).filter(Boolean))].sort();
    return m;
  }, [bankTx]);

  const resetFilters = () => {
    setCatFilter("ALL");
    setConFilter("ALL");
    setSearch("");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-black text-2xl text-[#eaeaea]">Zestawienia bankowe</h2>
          <p className="text-[#8a8a8a] text-sm">Import CSV z banku ING, analiza wydatków, transfery rodzinne, audyt</p>
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" onClick={resetFilters} size="sm">Resetuj filtry</Button>
        </div>
      </div>

      <Card header="Import CSV z banku">
        <div className="p-4">
          <div className="border border-[#2a2a2a] rounded-xl bg-[#141414] p-6 flex flex-col sm:flex-row gap-4 items-center">
            <label className="flex items-center gap-2 cursor-pointer bg-[#e61e1e] text-white px-6 py-3 rounded-lg font-bold hover:bg-[#b91515] transition">
              <Upload size={18} /> Wybierz plik(i) CSV
              <input type="file" accept=".csv,.txt" multiple onChange={handleImport} className="hidden" />
            </label>
            <span className="text-xs text-[#8a8a8a]">UTF-8 / Windows-1250 · separator ; , tab · daty DD.MM.YYYY / YYYY-MM-DD</span>
          </div>
          {files.length > 0 && (
            <div className="mt-3 p-3 rounded-lg bg-[#1e1e1e] border border-[#2a2a2a]/50 text-sm">
              <FileText size={14} className="mr-2 inline" /> Wczytane pliki: <span className="font-bold text-[#eaeaea]">{files.join(", ")}</span>
            </div>
          )}
          {importSummary && (
            <div className="mt-3 p-3 rounded-lg bg-[#1e1e1e] border border-[#2a2a2a]/50 text-sm">
              <span className="text-[#22c55e] font-bold">Dodano: {importSummary.added}</span>{" · "}
              <span className="text-[#f59e0b] font-bold">Pominięto (duplikaty): {importSummary.skipped}</span>{" · "}
              <span className="text-[#ef4444] font-bold">Błędy: {importSummary.errors}</span>
            </div>
          )}
        </div>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <StatCard value={formatPLN(kpi.payroll)} label="Wypłata (NOVIA)" icon={<Wallet size={20} />} />
        <StatCard value={`+${formatPLN(kpi.incomeAll)}`} label="Wpływy (bez transferów)" icon={<Plus size={20} />} />
        <StatCard value={formatPLN(kpi.spendReal)} label="Realne wydatki" icon={<CreditCard size={20} />} />
        <StatCard value={formatPLN(kpi.smartSaverOut)} label="Smart Saver (odłożone)" icon={<PieIcon size={20} />} />
        <StatCard value={formatPLN(kpi.familyTransfers)} label="Transfery rodzinne (bilans)" icon={<Activity size={20} />} />
        <StatCard value={bankTx.length} label="Transakcji w bazie" icon={<BarChart size={20} />} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <Card header="Transakcje — aktywny filtr">
            <div className="p-4">
              <div className="flex gap-3 mb-4">
                <Input
                  label="Szukaj"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Kontrahent, tytuł, kwota…"
                  className="flex-1"
                />
                <select
                  value={catFilter}
                  onChange={(e) => setCatFilter(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] outline-none focus:border-[#e61e1e]"
                >
                  <option value="ALL">Wszystkie kategorie</option>
                  {cats.map((c) => (<option key={c} value={c}>{c}</option>))}
                </select>
                <select
                  value={conFilter}
                  onChange={(e) => setConFilter(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] outline-none focus:border-[#e61e1e]"
                >
                  <option value="ALL">Wszyscy kontrahenci</option>
                  {cons.map((c) => (<option key={c} value={c}>{c}</option>))}
                </select>
              </div>
              {filtered.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-[#1e1e1e]">
                        <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Data</th>
                        <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Kontrahent (kanoniczny)</th>
                        <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Kontrahent (surowy)</th>
                        <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Tytuł</th>
                        <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a] text-right">Kwota</th>
                        <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Kategoria</th>
                        <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Plik</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map((t) => (
                        <tr key={t.id} className="border-b border-[#2a2a2a]/50 hover:bg-[#1e1e1e]/50">
                          <td className="px-4 py-2 text-xs text-[#eaeaea]">{formatDatePL(t.data)}</td>
                          <td className="px-4 py-2 text-xs font-bold text-[#eaeaea]">{t.contractorCanon || t.sprzedawca}</td>
                          <td className="px-4 py-2 text-xs text-[#8a8a8a] truncate max-w-[150px]">{t.contractorRaw || "-"}</td>
                          <td className="px-4 py-2 text-xs text-[#eaeaea]">{t.opis || t.originalTitle || "-"}</td>
                          <td className="px-4 py-2 text-xs font-bold text-right">
                            {t.kierunek === "wydatek" ? "-" : "+"}{formatPLN(t.kwota)}
                          </td>
                          <td className="px-4 py-2 text-xs text-[#8a8a8a]">{t.kategoria}</td>
                          <td className="px-4 py-2 text-xs text-[#8a8a8a] truncate max-w-[120px]">{t.bankSource || "-"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState icon={<AlertCircle size={32} strokeWidth={2} />} title="Brak transakcji" description="Wgraj plik CSV z banku, aby zobaczyć dane." />
              )}
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          <Card header="Statystyki">
            <div className="p-4 space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-[#8a8a8a]">Łącznie transakcji:</span>
                <span className="font-bold text-[#eaeaea]">{bankTx.length}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-[#8a8a8a]">Wypłata:</span>
                <span className="font-bold text-[#a78bfa]">{formatPLN(kpi.payroll)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-[#8a8a8a]">Wpływy (bez transferów):</span>
                <span className="font-bold text-[#22c55e]">{formatPLN(kpi.incomeAll)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-[#8a8a8a]">Realne wydatki:</span>
                <span className="font-bold text-[#ef4444]">{formatPLN(kpi.spendReal)}</span>
              </div>
              <div className="flex justify-between text-sm pt-2 border-t border-[#2a2a2a]">
                <span className="text-[#8a8a8a]">Smart Saver (odłożone):</span>
                <span className="font-bold text-[#38bdf8]">{formatPLN(kpi.smartSaverOut)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-[#8a8a8a]">Transfery rodzinne (bilans):</span>
                <span className="font-bold text-[#f59e0b]">{formatPLN(kpi.familyTransfers)}</span>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}