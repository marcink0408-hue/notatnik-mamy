// Notatnik Mamy – Transfery rodzinne (z ZESTAWIENIA)
import { useState, useMemo } from "react";
import { useStore } from "@/lib/store";
import { computeFamilyTransfers } from "@/lib/bankAggregates";
import { formatPLN, formatDatePL } from "@/utils/format";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import {
  ArrowLeft, Users, User, Plus, PieChart as PieIcon, BarChart, Activity,
  CreditCard, Wallet, AlertCircle, Search,
} from "lucide-react";

const FAMILY_PERSONS = [
  "Katarzyna Szczerba",
  "Marta Miklas",
  "Jacek Kowalewski",
  "Marcin Kowalewski",
  "Joanna Kowalewska",
  "Przelew na telefon",
];

export default function BankTransferRodzinny() {
  const { data, bankTransactions } = useStore();
  const bankTx = (bankTransactions || []).filter((t: any) => t.kategoria === "Transfer rodzinny");

  const [selectedPerson, setSelectedPerson] = useState<string | null>(null);
  const [search, setSearch] = useState<string>("");

  const personStats = useMemo(() => {
    const map = new Map<string, { count: number; in: number; out: number; balance: number }>();
    const rowsByPerson = new Map<string, any[]>();
    FAMILY_PERSONS.forEach((p) => map.set(p, { count: 0, in: 0, out: 0, balance: 0 }));

    bankTx.forEach((t) => {
      const person = t.familyPerson || t.contractorCanon || t.sprzedawca || "Inne osoby i firmy";
      const key = FAMILY_PERSONS.includes(person) ? person : "Inne osoby i firmy";
      if (!map.has(key)) map.set(key, { count: 0, in: 0, out: 0, balance: 0 });
      if (!rowsByPerson.has(key)) rowsByPerson.set(key, []);
      rowsByPerson.get(key)!.push(t);
      const cur = map.get(key)!;
      cur.count += 1;
    });

    return [...map.entries()]
      .map(([name, stats]) => {
        const rows = rowsByPerson.get(name) || [];
        const ft = computeFamilyTransfers(rows);
        return [name, { count: stats.count, in: ft.wplywy, out: ft.wyplywy, balance: ft.bilans }] as [string, { count: number; in: number; out: number; balance: number }];
      })
      .filter(([, v]) => v.count > 0)
      .sort((a, b) => Math.abs(b[1].balance) - Math.abs(a[1].balance));
  }, [bankTx]);

  const filteredPersons = personStats.filter(([name]) =>
    name.toLowerCase().includes(search.toLowerCase())
  );

  const selectedDetail = useMemo(() => {
    if (!selectedPerson) return null;
    const rows = bankTx.filter((t) => {
      const p = t.familyPerson || t.contractorCanon || t.sprzedawca || "Inne osoby i firmy";
      return p === selectedPerson;
    });
    const ft = computeFamilyTransfers(rows);
    return { rows, inSum: ft.wplywy, outSum: ft.wyplywy, balance: ft.bilans };
  }, [selectedPerson, bankTx]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-black text-2xl text-[#eaeaea]">Transfery rodzinne</h2>
          <p className="text-[#8a8a8a] text-sm">Automatyczne grupowanie transferów według osób z wyciągu bankowego</p>
        </div>
      </div>

      {selectedPerson ? (
        <div className="space-y-6">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={() => setSelectedPerson(null)}>
              <ArrowLeft size={18} /> Wróć do listy osób
            </Button>
          </div>
          <Card header={selectedPerson}>
            <div className="p-4">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="rounded-xl border border-[#2a2a2a] bg-[#141414] p-4 text-center">
                  <div className="text-xs font-bold text-[#8a8a8a] uppercase">Łączne wpływy</div>
                  <div className="text-2xl font-bold text-[#22c55e]">{formatPLN(selectedDetail?.inSum || 0)}</div>
                </div>
                <div className="rounded-xl border border-[#2a2a2a] bg-[#141414] p-4 text-center">
                  <div className="text-xs font-bold text-[#8a8a8a] uppercase">Łączne wypływy</div>
                  <div className="text-2xl font-bold text-[#ef4444]">{formatPLN(selectedDetail?.outSum || 0)}</div>
                </div>
                <div className="rounded-xl border border-[#2a2a2a] bg-[#141414] p-4 text-center">
                  <div className="text-xs font-bold text-[#8a8a8a] uppercase">Bilans</div>
                  <div className="text-2xl font-bold text-[#eaeaea]">{formatPLN(selectedDetail?.balance || 0)}</div>
                </div>
                <div className="rounded-xl border border-[#2a2a2a] bg-[#141414] p-4 text-center">
                  <div className="text-xs font-bold text-[#8a8a8a] uppercase">Liczba operacji</div>
                  <div className="text-2xl font-bold text-[#eaeaea]">{selectedDetail?.rows.length || 0}</div>
                </div>
              </div>
            </div>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="lg:col-span-2">
              <Card header="Historia transakcji">
                <div className="p-4">
                  {selectedDetail?.rows.length ? (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-sm">
                        <thead>
                          <tr className="bg-[#1e1e1e]">
                            <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Data</th>
                            <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Kontrahent (surowy)</th>
                            <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Rodzaj</th>
                            <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Tytuł</th>
                            <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a] text-right">Kwota</th>
                            <th className="px-4 py-3 text-xs font-bold text-[#8a8a8a] border-b border-[#2a2a2a]">Plik</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedDetail.rows.map((t) => (
                            <tr key={t.id} className="border-b border-[#2a2a2a]/50 hover:bg-[#1e1e1e]/50">
                              <td className="px-4 py-2 text-xs text-[#eaeaea]">{formatDatePL(t.data)}</td>
                              <td className="px-4 py-2 text-xs text-[#eaeaea]">{t.contractorRaw || "-"}</td>
                              <td className="px-4 py-2 text-xs text-[#8a8a8a]">
                                {t.kierunek === "przychód" ? <span className="text-[#22c55e] font-bold">Wpływ</span> : <span className="text-[#ef4444] font-bold">Wypływ</span>}
                              </td>
                              <td className="px-4 py-2 text-xs text-[#eaeaea]">{t.opis || t.originalTitle || "-"}</td>
                              <td className="px-4 py-2 text-xs font-bold text-right">
                                {t.kierunek === "wydatek" ? "-" : "+"}{formatPLN(t.kwota)}
                              </td>
                              <td className="px-4 py-2 text-xs text-[#8a8a8a] truncate max-w-[120px]">{t.bankSource || "-"}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <EmptyState icon={<AlertCircle size={32} strokeWidth={2} />} title="Brak transakcji" />
                  )}
                </div>
              </Card>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <Card header="Osoby — transfery rodzinne">
            <div className="p-4">
              <div className="mb-4">
                <Input
                  label="Szukaj osoby"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Wpisz nazwę osoby…"
                  className="w-full"
                />
              </div>

              {filteredPersons.length ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredPersons.map(([name, stats]) => (
                    <div
                      key={name}
                      onClick={() => setSelectedPerson(name)}
                      className="cursor-pointer group rounded-xl border border-[#2a2a2a] bg-[#141414] p-5 hover:border-[#e61e1e]/50 transition"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                          <Users size={20} className="text-[#e61e1e]" />
                          <span className="font-bold text-[#eaeaea]">{name}</span>
                        </div>
                        <span className="text-xs font-bold text-[#8a8a8a]">{stats.count}</span>
                      </div>
                      <div className="space-y-1 text-sm">
                        <div className="flex justify-between">
                          <span className="text-[#8a8a8a]">Wpływy</span>
                          <span className="text-[#22c55e] font-bold">{formatPLN(stats.in)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-[#8a8a8a]">Wypływy</span>
                          <span className="text-[#ef4444] font-bold">{formatPLN(stats.out)}</span>
                        </div>
                        <div className="flex justify-between pt-1 border-t border-[#2a2a2a]/30">
                          <span className="text-[#8a8a8a]">Bilans</span>
                          <span className={`font-bold ${stats.balance >= 0 ? "text-[#22c55e]" : "text-[#ef4444]"}`}>
                            {formatPLN(stats.balance)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState icon={<Users size={32} strokeWidth={2} />} title="Brak transferów rodzinnych" description="Nie wykryto transferów rodzinnych w zaimportowanych danych." />
              )}
            </div>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card header="Łączne statystyki">
              <div className="p-4 space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-[#8a8a8a]">Łączne wpływy:</span>
                  <span className="font-bold text-[#22c55e]">{formatPLN(personStats.reduce((s, [, v]) => s + v.in, 0))}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-[#8a8a8a]">Łączne wypływy:</span>
                  <span className="font-bold text-[#ef4444]">{formatPLN(personStats.reduce((s, [, v]) => s + v.out, 0))}</span>
                </div>
                <div className="flex justify-between text-sm pt-2 border-t border-[#2a2a2a]/30">
                  <span className="text-[#8a8a8a]">Bilans ogólny:</span>
                  <span className={`font-bold ${personStats.reduce((s, [, v]) => s + v.balance, 0) >= 0 ? "text-[#22c55e]" : "text-[#ef4444]"}`}>
                    {formatPLN(personStats.reduce((s, [, v]) => s + v.balance, 0))}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-[#8a8a8a]">Liczba osób:</span>
                  <span className="font-bold text-[#eaeaea]">{personStats.length}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-[#8a8a8a]">Łączna liczba operacji:</span>
                  <span className="font-bold text-[#eaeaea]">{personStats.reduce((s, [, v]) => s + v.count, 0)}</span>
                </div>
              </div>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}