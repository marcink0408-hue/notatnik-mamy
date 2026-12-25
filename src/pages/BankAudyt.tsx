// Notatnik Mamy – Audyt danych bankowych (tylko do odczytu)
// Kontroluje spójność między ZESTAWIENIA → Firebase a NOTATNIK MAMY oraz wykrywa
// potencjalne podwójne naliczenia tej samej transakcji w różnych zakładkach.
import { useState, useMemo } from "react";
import { useStore } from "@/lib/store";
import { formatPLN, formatDatePL } from "@/utils/format";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import {
  AlertCircle,
  Copy,
  CheckCircle,
  XCircle,
  RefreshCw,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import {
  isRealExpense,
  isRealIncome,
  isPayroll,
  isAmbiguous,
  computeFamilyTransfers,
  findPossibleDuplicates,
} from "@/lib/bankAggregates";

export default function BankAudyt() {
  const { bankTransactions, bankSyncStatus, data, update } = useStore();
  const bankTx = bankTransactions || [];
  const documents = data.documents || [];
  const transactions = data.transactions || [];
  const sync = bankSyncStatus || null;

  // ---------- Kontrola spójności i jakości danych ----------
  const sourceCount = sync?.transactionCount ?? 0;
  const fetchedCount = bankTx.length;
  const syncStatus = sync?.status ?? (bankTx.length > 0 ? "synced" : "brak_danych");

  const [selectedContractor, setSelectedContractor] = useState<string | null>(null);
  const [search, setSearch] = useState<string>("");

  const signatureCounts = useMemo(() => {
    const m = new Map<string, number>();
    bankTx.forEach((t) => {
      const key = t.signature || (t as any).sourceSignature || t.id || "";
      if (key) m.set(key, (m.get(key) || 0) + 1);
    });
    return m;
  }, [bankTx]);
  const duplicates = Array.from(signatureCounts.entries()).filter(([, c]) => c > 1);
  const duplicateRecords = bankTx.filter((t) => {
    const key = t.signature || (t as any).sourceSignature || t.id || "";
    return key && signatureCounts.get(key)! > 1;
  });

  const unmapped = useMemo(() => {
    const map = new Map<string, { count: number; sum: number; raw: string; titles: string[] }>();
    bankTx.forEach((t) => {
      if (t.mapped) return;
      const key = t.contractorRaw || t.sprzedawca || "(BRAK KONTRAHENTA)";
      if (!map.has(key)) map.set(key, { count: 0, sum: 0, raw: key, titles: [] });
      const cur = map.get(key)!;
      cur.count += 1;
      cur.sum += Math.abs(t.kwota || 0);
      if (t.opis) cur.titles.push(t.opis);
    });
    return [...map.entries()].sort((a, b) => Math.abs(b[1].sum) - Math.abs(a[1].sum));
  }, [bankTx]);

  const uncategorized = bankTx.filter(
    (t) =>
      !t.kategoria ||
      t.kategoria === "Inne" ||
      t.kategoria === "Do weryfikacji" ||
      t.kategoria === "Ignoruj"
  );
  const missingContractor = bankTx.filter(
    (t) => !t.contractorCanon && !t.contractorRaw && !t.sprzedawca
  );
  const ambiguousTransfers = bankTx.filter(
    (t) =>
      (t.kategoria === "Transfer rodzinny" || t.kategoria === "Transfer własny") &&
      (!t.familyPerson || t.familyPerson === "Inne osoby i firmy")
  );

  const realExpenses = bankTx.filter(isRealExpense);
  const realIncomes = bankTx.filter(isRealIncome);
  const payrolls = bankTx.filter(isPayroll);
  const ambiguousOps = bankTx.filter(isAmbiguous);

  const sumRealExpenses = realExpenses.reduce((a, t) => a + Math.abs(t.kwota || 0), 0);
  const sumRealIncomes = realIncomes.reduce((a, t) => a + (t.kwota || 0), 0);
  const sumPayroll = payrolls.reduce((a, t) => a + (t.kwota || 0), 0);
  const sumFamily = computeFamilyTransfers(bankTx).bilans;

  const possibleDuplicates = useMemo(
    () => findPossibleDuplicates(transactions, bankTx, documents),
    [transactions, bankTx, documents]
  );

  const [resolvedDuplicates, setResolvedDuplicates] = useState<Record<string, "same" | "separate">>({});

  const markSame = async (manualId: string, bankId: string) => {
    await update("transactions", manualId, { powiazanyBankId: bankId } as any);
    setResolvedDuplicates((prev) => ({ ...prev, [manualId]: "same" }));
  };

  const markSeparate = async (manualId: string) => {
    await update("transactions", manualId, { nieDuplikat: true } as any);
    setResolvedDuplicates((prev) => ({ ...prev, [manualId]: "separate" }));
  };

  const issues = useMemo(() => {
    const list: string[] = [];
    if (sourceCount > 0 && fetchedCount !== sourceCount) {
      list.push(
        `Pobrano ${fetchedCount} z ${sourceCount} rekordów źródłowych w Firebase (brak ${sourceCount - fetchedCount}).`
      );
    }
    if (duplicates.length > 0) {
      list.push(
        `Wykryto ${duplicates.length} sygnatur występujących więcej niż raz (${duplicateRecords.length} rekordów) – możliwe duplikaty.`
      );
    }
    if (uncategorized.length > 0) {
      list.push(`${uncategorized.length} transakcji bez kategorii lub z kategorią „Inne/Do weryfikacji”.`);
    }
    if (missingContractor.length > 0) {
      list.push(`${missingContractor.length} transakcji bez kontrahenta.`);
    }
    if (ambiguousTransfers.length > 0) {
      list.push(
        `${ambiguousTransfers.length} transferów bez wiarygodnie rozpoznanego odbiorcy/nadawcy (niedostateczne dane).`
      );
    }
    if (ambiguousOps.length > 0) {
      list.push(`${ambiguousOps.length} transakcji niejednoznacznych (nie zaliczono ani do przychodów, ani do wydatków).`);
    }
    if (list.length === 0) list.push("Brak wykrytych problemów – dane spójne.");
    return list;
  }, [
    sourceCount,
    fetchedCount,
    duplicates.length,
    duplicateRecords.length,
    uncategorized.length,
    missingContractor.length,
    ambiguousTransfers.length,
    ambiguousOps.length,
  ]);

  const filtered = unmapped.filter(([name]) =>
    name.toLowerCase().includes(search.toLowerCase())
  );

  const selected = filtered.find(([name]) => name === selectedContractor);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-black text-2xl text-[#eaeaea]">Audyt danych bankowych</h2>
          <p className="text-[#8a8a8a] text-sm">
            Spójność ZESTAWIENIA → Firebase → NOTATNIK MAMY oraz wykrywanie podwójnych naliczeń.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={syncStatus === "synced" && fetchedCount > 0 ? "secondary" : "default"} className="text-[10px]">
            {syncStatus === "synced" ? "Synchronizowano" : syncStatus === "brak_danych" ? "Brak danych" : "Niesynchronicznie"}
          </Badge>
          <Button variant="ghost" size="sm" onClick={() => window.location.reload()}>
            <RefreshCw size={14} /> Odśwież
          </Button>
        </div>
      </div>


      {/* Karty kontrolne spójności */}
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <div className="rounded-xl border border-[#2a2a2a] bg-[#141414] p-4">
          <div className="text-xs font-bold text-[#8a8a8a] mb-1">Rekordy źródłowe (Firebase)</div>
          <div className="text-2xl font-bold text-[#eaeaea]">{sourceCount}</div>
        </div>
        <div className="rounded-xl border border-[#2a2a2a] bg-[#141414] p-4">
          <div className="text-xs font-bold text-[#8a8a8a] mb-1">Pobrane przez NOTATNIK</div>
          <div className={"text-2xl font-bold " + (fetchedCount === sourceCount && sourceCount > 0 ? "text-[#22c55e]" : "text-[#ef4444]")}>{fetchedCount}</div>
        </div>
        <div className="rounded-xl border border-[#2a2a2a] bg-[#141414] p-4">
          <div className="text-xs font-bold text-[#8a8a8a] mb-1">Duplikaty (sygnatura)</div>
          <div className={"text-2xl font-bold " + (duplicates.length > 0 ? "text-[#ef4444]" : "text-[#22c55e]")}>{duplicates.length}</div>
        </div>
        <div className="rounded-xl border border-[#2a2a2a] bg-[#141414] p-4">
          <div className="text-xs font-bold text-[#8a8a8a] mb-1">Brak kategorii / niekategoryzowane</div>
          <div className={"text-2xl font-bold " + (uncategorized.length > 0 ? "text-[#ef4444]" : "text-[#22c55e]")}>{uncategorized.length}</div>
        </div>
        <div className="rounded-xl border border-[#2a2a2a] bg-[#141414] p-4">
          <div className="text-xs font-bold text-[#8a8a8a] mb-1">Brak kontrahenta</div>
          <div className={"text-2xl font-bold " + (missingContractor.length > 0 ? "text-[#ef4444]" : "text-[#22c55e]")}>{missingContractor.length}</div>
        </div>
        <div className="rounded-xl border border-[#2a2a2a] bg-[#141414] p-4">
          <div className="text-xs font-bold text-[#8a8a8a] mb-1">Niejednoznaczne transfery</div>
          <div className={"text-2xl font-bold " + (ambiguousTransfers.length > 0 ? "text-[#ef4444]" : "text-[#22c55e]")}>{ambiguousTransfers.length}</div>
        </div>
      </div>
      {/* Suma wydatków i przychodów – jedna liczba dla wszystkich zakładek */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="rounded-xl border border-[#2a2a2a] bg-[#141414] p-4">
          <div className="text-xs font-bold text-[#ef4444] uppercase">Realne wydatki (bank)</div>
          <div className="text-2xl font-bold text-[#eaeaea]">{formatPLN(sumRealExpenses)}</div>
          <div className="text-[11px] text-[#8a8a8a] mt-1">Bez transferów i Smart Saver</div>
        </div>
        <div className="rounded-xl border border-[#2a2a2a] bg-[#141414] p-4">
          <div className="text-xs font-bold text-[#22c55e] uppercase">Realne przychody (bank)</div>
          <div className="text-2xl font-bold text-[#eaeaea]">{formatPLN(sumRealIncomes)}</div>
          <div className="text-[11px] text-[#8a8a8a] mt-1">Bez transferów, Smart Saver, Wypłaty</div>
        </div>
        <div className="rounded-xl border border-[#2a2a2a] bg-[#141414] p-4">
          <div className="text-xs font-bold text-[#a78bfa] uppercase">Wynagrodzenie NOVIA (bank)</div>
          <div className="text-2xl font-bold text-[#eaeaea]">{formatPLN(sumPayroll)}</div>
        </div>
        <div className="rounded-xl border border-[#2a2a2a] bg-[#141414] p-4">
          <div className="text-xs font-bold text-[#f59e0b] uppercase">Transfery rodzinne (bilans)</div>
          <div className="text-2xl font-bold text-[#eaeaea]">{formatPLN(sumFamily)}</div>
        </div>
      </div>
      {/* Możliwe duplikaty */ }
      {possibleDuplicates.length > 0 && (
        <Card header="Możliwe duplikaty">
          <div className="p-4 space-y-4">
            <p className="text-sm text-[#8a8a8a]">
              Poniższe pary mają tę samą kierunek, zbliżoną kwotę (różnica &lt; 0.005) i datę różniącą się max. 14 dni. Nadal wchodzą do sum – zdecyzuj, czy to ta sama operacja.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#1e1e1e]">
                    <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Data</th>
                    <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Opis (ręczna)</th>
                    <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a] text-right">Kwota (ręczna)</th>
                    <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Opis (bank)</th>
                    <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a] text-right">Kwota (bank)</th>
                    <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Akcja</th>
                  </tr>
                </thead>
                <tbody>
                  {possibleDuplicates.map(({ manual, bank }: { manual: any; bank: any }, idx: number) => {
                    const resolved = resolvedDuplicates[String(manual.id)];
                    return (
                      <tr key={`dup-${idx}`} className="border-b border-[#2a2a2a]/50">
                        <td className="px-4 py-2 text-xs text-[#eaeaea]">{formatDatePL(manual.data)}</td>
                        <td className="px-4 py-2 text-xs text-[#eaeaea]">{manual.opis || manual.sprzedawca || "-"}</td>
                        <td className="px-4 py-2 text-xs text-[#eaeaea] text-right">{formatPLN(manual.kwota)}</td>
                        <td className="px-4 py-2 text-xs text-[#eaeaea]">{bank.opis || bank.originalTitle || bank.sprzedawca || "-"}</td>
                        <td className="px-4 py-2 text-xs text-[#eaeaea] text-right">{formatPLN(bank.kwota)}</td>
                        <td className="px-4 py-2">
                          <div className="flex gap-1">
                            {resolved === "same" ? (
                              <span className="text-[10px] text-[#22c55e] font-bold">Zgoda: ta sama operacja</span>
                            ) : resolved === "separate" ? (
                              <span className="text-[10px] text-[#f59e0b] font-bold">Zgoda: osobne operacje</span>
                            ) : (
                              <>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => markSame(String(manual.id), String(bank.id))}
                                >
                                  To ta sama operacja
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => markSeparate(String(manual.id))}
                                >
                                  To osobne operacje
                                </Button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </Card>
      )}
      <Card header="Wykryte problemy i niezgodności">
        <div className="p-4 space-y-2">
          {issues.map((issue, i) => (
            <div key={i} className="flex items-start gap-2">
              {issue.startsWith("Brak wykrytych") ? (
                <CheckCircle size={14} className="text-[#22c55e] mt-0.5 shrink-0" />
              ) : (
                <XCircle size={14} className="text-[#ef4444] mt-0.5 shrink-0" />
              )}
              <span className="text-sm text-[#eaeaea]">{issue}</span>
            </div>
          ))}
        </div>
      </Card>


      {/* Nieprzypisani kontrahenci (zachowane) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <Card header="Nieprzypisani kontrahenci">
            <div className="p-4">
              <div className="mb-4">
                <Input
                  label="Szukaj kontrahenta"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Wpisz nazwę kontrahenta…"
                  className="w-full"
                />
              </div>
              <div className="text-xs text-[#8a8a8a] mb-3">
                Znaleziono {filtered.length} nieprzypisanych kontrahentów z {unmapped.length} ogółem
              </div>
              {filtered.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-[#1e1e1e]">
                        <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Kontrahent (surowy)</th>
                        <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a] text-right">Operacji</th>
                        <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a] text-right">Suma</th>
                        <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Akcja</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map(([name, stats]) => (
                        <tr key={name} className="border-b border-[#2a2a2a]/50 hover:bg-[#1e1e1e]/50 cursor-pointer group" onClick={() => setSelectedContractor(name)}>
                          <td className="px-4 py-2 text-xs text-[#eaeaea] font-bold">{name}</td>
                          <td className="px-4 py-2 text-xs text-[#eaeaea] text-right">{stats.count}</td>
                          <td className="px-4 py-2 text-xs text-[#eaeaea] text-right">{formatPLN(stats.sum)}</td>
                          <td className="px-4 py-2 text-xs"><span className="text-xs text-[#38bdf8] underline">Wybierz</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState icon={<AlertCircle size={32} strokeWidth={2} />} title="Brak nieprzypisanych kontrahentów" description="Wszystkie kontrahenci zostały zaklasyfikowane przez reguły." />
              )}
            </div>
          </Card>
        </div>
        <div>
          <Card header={selectedContractor ? ("Reguła dla: " + selectedContractor) : "Wybierz kontrahenta"}>
            <div className="p-4">
              {!selectedContractor ? (
                <div className="text-center py-8 text-[#8a8a8a]">
                  <AlertCircle size={32} className="mx-auto mb-3 text-[#8a8a8a]/50" />
                  <p className="text-sm">Wybierz kontrahenta z listy po lewej, aby wygenerować regułę.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="mb-3">
                    <label className="block text-xs font-bold text-[#8a8a8a] mb-1">Surowa nazwa kontrahenta</label>
                    <input type="text" value={selected?.[1]?.raw || ""} readOnly className="w-full px-3 py-2 rounded-lg border border-[#2a2a2a] bg-[#0f172a] text-[#eaeaea]" />
                  </div>
                  <div className="mb-3">
                    <label className="block text-xs font-bold text-[#8a8a8a] mb-1">Liczba operacji</label>
                    <div className="text-sm text-[#eaeaea]">{selected?.[1].count || 0}</div>
                  </div>
                  <div className="mb-3">
                    <label className="block text-xs font-bold text-[#8a8a8a] mb-1">Łączna wartość</label>
                    <div className="text-sm text-[#eaeaea]">{formatPLN(selected?.[1].sum || 0)}</div>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="primary" size="sm" onClick={() => {
                      navigator.clipboard.writeText(String(selected?.[1]?.raw) + ': "Kategoria"');
                      alert("Skopiowano wpis reguły do schowka");
                    }}>
                      <Copy size={16} className="mr-1" /> Kopiuj wpis reguły
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setSelectedContractor(null)}>Wyczyść</Button>
                  </div>
                  <p className="text-[11px] text-[#8a8a8a] mt-2">
                    Reguła zostanie zapisana w bazie Firebase i użyta przy kolejnych importach CSV.
                  </p>
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>
      <div className="text-[11px] text-[#8a8a8a] mt-4">
        Uwaga: wszystkie zakładki (Pulpit, Wydatki, Analiza, Budżet) liczą realne wydatki i przychody z tego samego
        zbioru bankowego (notatnik_mamy/bank_data). Transakcja nie jest wielokrotnie doliczana do sum finansowych.
      </div>
    </div>
  );
}
