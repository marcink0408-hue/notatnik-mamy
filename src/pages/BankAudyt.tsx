// Notatnik Mamy – Audyt i nieprzypisani kontrahenci
import { useState, useMemo } from "react";
import { useStore } from "@/lib/store";
import { formatPLN, formatDatePL } from "@/utils/format";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Search, AlertCircle, Copy, FileText, Plus } from "lucide-react";

export default function BankAudyt() {
  const { data } = useStore();
  const transactions = data.transactions || [];
  const bankTx = transactions.filter((t: any) => t.bankSource);

  const [selectedContractor, setSelectedContractor] = useState<string | null>(null);
  const [search, setSearch] = useState<string>("");

  const unmapped = useMemo(() => {
    const map = new Map<string, { count: number; sum: number; raw: string; titles: string[] }>();
    bankTx.forEach((t) => {
      if (t.mapped) return;
      const key = t.contractorRaw || t.sprzedawca || "(BRAK KONTRAHENTA)";
      if (!map.has(key)) map.set(key, { count: 0, sum: 0, raw: key, titles: [] });
      const cur = map.get(key)!;
      cur.count += 1;
      cur.sum += Math.abs(t.kwota);
      if (t.opis) cur.titles.push(t.opis);
    });
    return [...map.entries()].sort((a, b) => Math.abs(b[1].sum) - Math.abs(a[1].sum));
  }, [bankTx]);

  const filtered = unmapped.filter(([name]) =>
    name.toLowerCase().includes(search.toLowerCase())
  );

  const selected = filtered.find(([name]) => name === selectedContractor);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-black text-2xl text-[#eaeaea]">Audyt i nieprzypisani</h2>
          <p className="text-[#8a8a8a] text-sm">Kontrahenci, których nie rozpoznano przez reguły klasyfikacji</p>
        </div>
      </div>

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
                        <tr key={name} className="border-b border-[#2a2a2a]/50 hover:bg-[#1e1e1e]/50 cursor-pointer group"
                          onClick={() => setSelectedContractor(name)}
                        >
                          <td className="px-4 py-2 text-xs text-[#eaeaea] font-bold">{name}</td>
                          <td className="px-4 py-2 text-xs text-[#eaeaea] text-right">{stats.count}</td>
                          <td className="px-4 py-2 text-xs text-[#eaeaea] text-right">{formatPLN(stats.sum)}</td>
                          <td className="px-4 py-2 text-xs">
                            <span className="text-xs text-[#38bdf8] underline">Wybierz</span>
                          </td>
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
          <Card header={selectedContractor ? `Reguła dla: ${selectedContractor}` : "Wybierz kontrahenta"}>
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
                    <input type="text" value={selected?.raw || ""} readOnly className="w-full px-3 py-2 rounded-lg border border-[#2a2a2a] bg-[#0f172a] text-[#eaeaea]" />
                  </div>

                  <div className="mb-3">
                    <label className="block text-xs font-bold text-[#8a8a8a] mb-1">Liczba operacji</label>
                    <div className="text-sm text-[#eaeaea]">{selected?.[1].count || 0}</div>
                  </div>

                  <div className="mb-3">
                    <label className="block text-xs font-bold text-[#8a8a8a] mb-1">Łączna wartość</label>
                    <div className="text-sm text-[#eaeaea]">{formatPLN(selected?.[1].sum || 0)}</div>
                  </div>

                  <div className="mb-3">
                    <label className="block text-xs font-bold text-[#8a8a8a] mb-1">Kategoria</label>
                    <select className="w-full px-3 py-2 rounded-lg border border-[#2a2a2a] bg-[#0f172a] text-[#eaeaea]">
                      <option>Zakupy spożywcze</option>
                      <option>Transport</option>
                      <option>Media / Abonament</option>
                      <option>Drogeria / Zdrowie</option>
                      <option>Jedzenie na mieście</option>
                      <option>Dom / Ubrania / Zwierzęta</option>
                      <option>RTV / AGD / Elektryka</option>
                      <option>Gotówka</option>
                      <option>Transfer własny</option>
                      <option>Transfer rodzinny</option>
                      <option>Transfer bankowy</option>
                      <option>Spłata karty</option>
                      <option>Inne</option>
                    </select>
                  </div>

                  <div className="flex gap-2">
                    <Button variant="primary" size="sm" onClick={() => {
                      navigator.clipboard.writeText(`${selected?.raw}: "Kategoria"`);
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
    </div>
  );
}