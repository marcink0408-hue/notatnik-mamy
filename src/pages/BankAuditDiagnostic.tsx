// Notatnik Mamy – Read-Only Bank Data Audit Diagnostic Page
// Displays comparison between Firebase RTDB, ZESTAWIENIA, and Notatnik Mamy.
// READ-ONLY: does not modify Firebase or app data.
import { useState, useEffect, useMemo } from "react";
import { useStore } from "@/lib/store";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Clock, ArrowRight, CheckCircle, XCircle } from "lucide-react";

const DATABASE_URL = "https://marcin-dom-default-rtdb.europe-west1.firebasedatabase.app";
const BANK_DATA_PATH = "/notatnik_mamy/bank_data/transactions";
const SYNC_METADATA_PATH = "/notatnik_mamy/bank_data/sync_metadata";

async function fetchJson(path: string): Promise<any> {
  const url = DATABASE_URL + path + ".json";
  const response = await fetch(url);
  if (!response.ok) throw new Error("HTTP " + response.status + " for " + url);
  return response.json();
}

interface FirebaseRecord {
  firebaseKey: string;
  bank: string;
  dateISO: string | null;
  date: string | null;
  amount: number | null;
  title: string | null;
  contractor: string | null;
  signature: string | null;
  category: string | null;
}

interface AuditResult {
  firebaseTotal: number;
  perBank: Record<string, number>;
  notatnikCount: number;
  difference: number | null;
  syncMetadataCount: number | null;
  records: FirebaseRecord[];
  issues: string[];
  rootCause: string;
  uniqueCount: number;
  duplicateCount: number;
  duplicateRecords: FirebaseRecord[];
}

export default function BankAuditDiagnostic() {
  const { bankTransactions } = useStore();
  const bankTx = bankTransactions || [];
  const [audit, setAudit] = useState<AuditResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function runAudit() {
      try {
        setLoading(true);
        setError(null);

        const allTransactions = await fetchJson(BANK_DATA_PATH);

        const perBank: Record<string, number> = {};
        let firebaseTotal = 0;
        const records: FirebaseRecord[] = [];

        if (allTransactions && typeof allTransactions === "object") {
          const bankNames = Object.keys(allTransactions).sort();
          for (const bankName of bankNames) {
            const bankData = allTransactions[bankName];
            if (!bankData || typeof bankData !== "object") continue;
            const txKeys = Object.keys(bankData);
            perBank[bankName] = txKeys.length;
            firebaseTotal += txKeys.length;
            for (const txKey of txKeys) {
              const val = bankData[txKey];
              records.push({
                firebaseKey: txKey,
                bank: bankName,
                dateISO: val?.dateISO || val?.date || null,
                date: val?.date || null,
                amount: val?.amount ?? null,
                title: val?.title || val?.opis || val?.originalTitle || null,
                contractor: val?.contractor || val?.contractorCanon || val?.contractorRaw || val?.sprzedawca || null,
                signature: val?.signature || val?.originalTxId || null,
                category: val?.finalCategory || val?.category || null,
              });
            }
          }
        }

        let syncMetadataCount: number | null = null;
        try {
          const syncMeta = await fetchJson(SYNC_METADATA_PATH);
          syncMetadataCount = syncMeta?.transactionCount ?? null;
        } catch {
          syncMetadataCount = null;
        }

        const notatnikCount = bankTx.length;
        const difference = syncMetadataCount !== null ? syncMetadataCount - firebaseTotal : null;

        // Wykryj duplikaty sygnatur w Firebase
        const sigCounts = new Map<string, number>();
        const dupRecords: FirebaseRecord[] = [];
        records.forEach((r) => {
          const sig = r.signature || r.firebaseKey;
          sigCounts.set(sig, (sigCounts.get(sig) || 0) + 1);
        });
        records.forEach((r) => {
          const sig = r.signature || r.firebaseKey;
          if (sigCounts.get(sig)! > 1) {
            dupRecords.push(r);
          }
        });
        const uniqueCount = sigCounts.size;
        const duplicateCount = dupRecords.length;

        const issues: string[] = [];
        if (syncMetadataCount !== null && syncMetadataCount !== firebaseTotal) {
          issues.push("sync_metadata.transactionCount (" + syncMetadataCount + ") nie zgadza się z rzeczywistą liczbą rekordów w Firebase (" + firebaseTotal + ")");
        }
        const notatnikDiff = firebaseTotal - notatnikCount;
        if (notatnikDiff !== 0) {
          issues.push("Różnica między Firebase (" + firebaseTotal + ") a NOTATNIK (" + notatnikCount + "): " + notatnikDiff);
        } else {
          issues.push("NOTATNIK poprawnie odczytuje wszystkie " + firebaseTotal + " rekordy z Firebase");
        }
        if (duplicateCount > 0) {
          issues.push("Wykryto " + duplicateCount + " rekordów z powtarzającymi się sygnaturami (duplikaty techniczne)");
        }

        const zeroAmount = records.filter((r) => r.amount === 0).length;
        if (zeroAmount > 0) {
          issues.push(zeroAmount + " rekordów ma kwotę = 0");
        }

        let rootCause = "";
        if (syncMetadataCount !== null && syncMetadataCount !== firebaseTotal && notatnikDiff === 0) {
          rootCause = "Różnica między metadanymi a Firebase, ale NOTATNIK poprawnie odczytuje wszystkie rekordy z Firebase. Problem w metadanych synchronizacji.";
        } else if (notatnikDiff !== 0) {
          rootCause = "Różnica między Firebase a NOTATNIK – problem w odczycie/konwersji w aplikacji.";
        } else if (syncMetadataCount !== null && syncMetadataCount === firebaseTotal && notatnikDiff === 0) {
          rootCause = "Brak rozbieżności – wszystkie rekordy są zsynchronizowane i poprawnie odczytywane.";
        } else if (syncMetadataCount === null) {
          rootCause = "Brak danych do porównania (brak sync_metadata).";
        } else {
          rootCause = "Wykryto wiele rozbieżności – wymagana dalsza analiza.";
        }

        if (!cancelled) {
          setAudit({
            firebaseTotal,
            perBank,
            notatnikCount,
            difference,
            syncMetadataCount,
            records,
            issues,
            rootCause,
            uniqueCount,
            duplicateCount,
            duplicateRecords: dupRecords,
          });
        }
      } catch (e: any) {
        if (!cancelled) {
          setError(e?.message || "Błąd podczas audytu");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    runAudit();
    return () => { cancelled = true; };
  }, []);

  const stats = useMemo(() => {
    if (!audit) return null;
    const negative = audit.records.filter((r) => r.amount && r.amount < 0).length;
    const positive = audit.records.filter((r) => r.amount && r.amount > 0).length;
    const zero = audit.records.filter((r) => r.amount === 0).length;
    const missingDate = audit.records.filter((r) => !r.dateISO && !r.date).length;
    const missingSig = audit.records.filter((r) => !r.signature).length;
    return { negative, positive, zero, missingDate, missingSig, uniqueCount: audit.uniqueCount, duplicateCount: audit.duplicateCount };
  }, [audit]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="font-black text-2xl text-[#eaeaea]">Audyt Danych Bankowych</h2>
            <p className="text-[#8a8a8a] text-sm">Porównanie Firebase ↔ ZESTAWIENIA ↔ NOTATNIK</p>
          </div>
        </div>
        <div className="animate-pulse flex items-center gap-2 text-[#8a8a8a]">
          <Clock size={18} /> Ładowanie danych z Firebase…
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="font-black text-2xl text-[#eaeaea]">Audyt Danych Bankowych</h2>
            <p className="text-[#8a8a8a] text-sm">Porównanie Firebase ↔ ZESTAWIENIA ↔ NOTATNIK</p>
          </div>
        </div>
        <Card header="Błąd">
          <div className="p-4 text-[#ef4444] text-sm">{error}</div>
        </Card>
      </div>
    );
  }

  if (!audit) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-black text-2xl text-[#eaeaea]">Audyt Danych Bankowych</h2>
          <p className="text-[#8a8a8a] text-sm">
            Porównanie Firebase RTDB ↔ ZESTAWIENIA ↔ NOTATNIK MAMY
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" size="sm" onClick={() => window.location.reload()}>
            <ArrowRight size={14} /> Odśwież
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card header="Firebase RTDB">
          <div className="p-4">
            <div className="text-2xl font-bold text-[#38bdf8]">{audit.firebaseTotal}</div>
            <div className="text-xs text-[#8a8a8a]">rekordów w bank_data/transactions</div>
          </div>
        </Card>
        <Card header="NOTATNIK MAMY">
          <div className="p-4">
            <div className="text-2xl font-bold text-[#22c55e]">{audit.notatnikCount}</div>
            <div className="text-xs text-[#8a8a8a]">transakcji odczytanych przez aplikację</div>
          </div>
        </Card>
        <Card header="Różnica (metadane vs Firebase)">
          <div className="p-4">
            <div className={`text-2xl font-bold ${audit.difference !== null && audit.difference > 0 ? "text-[#ef4444]" : "text-[#22c55e]"}`}>
              {audit.difference !== null && audit.difference > 0 ? "-" : ""}{audit.difference !== null ? Math.abs(audit.difference) : "—"}
            </div>
            <div className="text-xs text-[#8a8a8a]">rekordów różnicy między metadanymi a Firebase</div>
          </div>
        </Card>
      </div>


      <Card header="Rekordy wg podwęzłów Firebase">
        <div className="p-4 overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#1e1e1e]">
                <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Podwęzeł</th>
                <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a] text-right">Liczba rekordów</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(audit.perBank).map(([bank, count]) => (
                <tr key={bank} className="border-b border-[#2a2a2a]/50">
                  <td className="px-4 py-2 text-xs text-[#eaeaea] font-bold">{bank}</td>
                  <td className="px-4 py-2 text-xs text-[#eaeaea] text-right">{count}</td>
                </tr>
              ))}
              <tr className="bg-[#141414]/50 font-bold">
                <td className="px-4 py-2 text-xs text-[#38bdf8]">RAZEM</td>
                <td className="px-4 py-2 text-xs text-[#38bdf8] text-right">{audit.firebaseTotal}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </Card>


      <Card header="Metadane synchronizacji (tylko do wglądu)">
        <div className="p-4">
          <div className="flex justify-between text-sm mb-2">
            <span className="text-[#8a8a8a]">transactionCount w metadanych:</span>
            <span className="font-bold text-[#eaeaea]">{audit.syncMetadataCount ?? "brak danych"}</span>
          </div>
          <div className="flex justify-between text-sm mb-2">
            <span className="text-[#8a8a8a]">Rzeczywista liczba w Firebase:</span>
            <span className="font-bold text-[#eaeaea]">{audit.firebaseTotal}</span>
          </div>
          {audit.syncMetadataCount !== null && audit.syncMetadataCount !== audit.firebaseTotal && (
            <div className="flex justify-between text-sm mt-2">
              <span className="text-[#ef4444] text-xs">⚠ Niezgodność metadanych z rzeczywistością</span>
            </div>
          )}
        </div>
      </Card>


      {stats && (
        <Card header="Pełność pól rekordów">
          <div className="p-4 grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-[#141414] rounded-xl p-3">
              <div className="text-xs text-[#8a8a8a]">Ujemne kwoty (wydatki)</div>
              <div className="text-lg font-bold text-[#ef4444]">{stats.negative}</div>
            </div>
            <div className="bg-[#141414] rounded-xl p-3">
              <div className="text-xs text-[#8a8a8a]">Dodatnie kwoty (przychody)</div>
              <div className="text-lg font-bold text-[#22c55e]">{stats.positive}</div>
            </div>
            <div className="bg-[#141414] rounded-xl p-3">
              <div className="text-xs text-[#8a8a8a]">Kwota = 0</div>
              <div className="text-lg font-bold text-[#f59e0b]">{stats.zero}</div>
            </div>
            <div className="bg-[#141414] rounded-xl p-3">
              <div className="text-xs text-[#8a8a8a]">Brak daty</div>
              <div className="text-lg font-bold text-[#ef4444]">{stats.missingDate}</div>
            </div>
            <div className="bg-[#141414] rounded-xl p-3">
              <div className="text-xs text-[#8a8a8a]">Brak sygnatury</div>
              <div className="text-lg font-bold text-[#ef4444]">{stats.missingSig}</div>
            </div>
            <div className="bg-[#141414] rounded-xl p-3">
              <div className="text-xs text-[#8a8a8a]">Unikalne sygnatury</div>
              <div className={`text-lg font-bold ${stats.uniqueCount !== stats.negative + stats.positive + stats.zero ? "text-[#ef4444]" : "text-[#22c55e]"}`}>{stats.uniqueCount}</div>
            </div>
            <div className="bg-[#141414] rounded-xl p-3">
              <div className="text-xs text-[#8a8a8a]">Duplikaty techniczne</div>
              <div className={`text-lg font-bold ${stats.duplicateCount > 0 ? "text-[#ef4444]" : "text-[#22c55e]"}`}>{stats.duplicateCount}</div>
            </div>
          </div>
        </Card>
      )}

      <Card header="Wykryte problemy">
        <div className="p-4 space-y-2">
          {audit.issues.length > 0 ? (
            audit.issues.map((issue, i) => (
              <div key={i} className="flex items-start gap-2">
                <XCircle size={14} className="text-[#ef4444] mt-0.5 shrink-0" />
                <span className="text-sm text-[#eaeaea]">{issue}</span>
              </div>
            ))
          ) : (
            <div className="text-sm text-[#22c55e]"><CheckCircle size={14} className="mr-2" /> Brak wykrytych problemów.</div>
          )}
        </div>
      </Card>

      {audit.duplicateCount > 0 && (
        <Card header="Duplikaty techniczne (sygnatura powtarza się)">
          <div className="p-4 overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#1e1e1e]">
                  <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Klucz Firebase</th>
                  <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Data</th>
                  <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a] text-right">Kwota</th>
                  <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Kontrahent</th>
                  <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Opis</th>
                  <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Sygnatura</th>
                </tr>
              </thead>
              <tbody>
                {audit.duplicateRecords.map((r) => (
                  <tr key={r.firebaseKey} className="border-b border-[#2a2a2a]/50">
                    <td className="px-4 py-2 text-xs text-[#8a8a8a] truncate max-w-[120px]">{r.firebaseKey}</td>
                    <td className="px-4 py-2 text-xs text-[#eaeaea]">{r.date || r.dateISO || "-"}</td>
                    <td className="px-4 py-2 text-xs text-[#eaeaea] text-right">{r.amount !== null ? (r.amount < 0 ? "-" : "+") + Math.abs(r.amount).toFixed(2) : "-"}</td>
                    <td className="px-4 py-2 text-xs text-[#eaeaea] truncate max-w-[100px]">{r.contractor || "-"}</td>
                    <td className="px-4 py-2 text-xs text-[#eaeaea] truncate max-w-[120px]">{r.title || "-"}</td>
                    <td className="px-4 py-2 text-xs text-[#8a8a8a] truncate max-w-[200px]">{r.signature || "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Card header="Wniosek diagnostyczny">
        <div className="p-4 bg-[#141414] rounded-lg border border-[#2a2a2a]">
          <p className="text-sm text-[#eaeaea] whitespace-pre-wrap">{audit.rootCause}</p>
        </div>
      </Card>

      <Card header="Przykładowe rekordy z Firebase (pierwsze 5)">
        <div className="p-4 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#1e1e1e]">
                <th className="px-4 py-2 text-[10px] font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Klucz Firebase</th>
                <th className="px-4 py-2 text-[10px] font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Data</th>
                <th className="px-4 py-2 text-[10px] font-bold text-[#8a8a8a] border-b border-[#2a2a2a] text-right">Kwota</th>
                <th className="px-4 py-2 text-[10px] font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Kontrahent</th>
                <th className="px-4 py-2 text-[10px] font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Opis</th>
                <th className="px-4 py-2 text-[10px] font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Kategoria</th>
              </tr>
            </thead>
            <tbody>
              {audit.records.slice(0, 5).map((r) => (
                <tr key={r.firebaseKey} className="border-b border-[#2a2a2a]/50">
                  <td className="px-4 py-2 text-[#8a8a8a] truncate max-w-[120px]">{r.firebaseKey}</td>
                  <td className="px-4 py-2 text-[#eaeaea]">{r.date || r.dateISO || "-"}</td>
                  <td className="px-4 py-2 text-[#eaeaea] text-right">{r.amount !== null ? (r.amount < 0 ? "-" : "+") + Math.abs(r.amount).toFixed(2) : "-"}</td>
                  <td className="px-4 py-2 text-[#eaeaea] truncate max-w-[100px]">{r.contractor || "-"}</td>
                  <td className="px-4 py-2 text-[#eaeaea] truncate max-w-[120px]">{r.title || "-"}</td>
                  <td className="px-4 py-2 text-[#8a8a8a] truncate max-w-[80px]">{r.category || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-[#8a8a8a] mt-2 text-right">
          Pełna lista {audit.records.length} rekordów w raporcie JSON: scripts/audit-report.json
        </p>
      </Card>
    </div>
  );
}

