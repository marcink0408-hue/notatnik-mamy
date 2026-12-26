import { Link } from "react-router-dom";
import { Card, ItemRow } from "./ui";
import { Balance, forecast, zl, ymd } from "./logic";

type F = ReturnType<typeof forecast>;
export default function Start({ f, balances, skipped, toggle }: { f: F; balances: Balance[]; skipped: string[]; toggle: (a: string) => void }) {
  const week = ymd(new Date(Date.now() + 7 * 864e5));
  const today = ymd(new Date());
  const urgent = f.items.filter((i) => i.status === "po terminie" || i.status === "brak danych" || (i.status === "do zapłaty" && i.due <= week));
  const stale = !f.dataTo || (Date.parse(today) - Date.parse(f.dataTo)) / 864e5 > 7;
  const verdict = f.end === null ? ["text-[#8a8a8a]", "Brak sald kont. Wczytaj wyciąg w ZESTAWIENIACH."]
    : f.end < 0 ? ["text-red-500", `Może zabraknąć ok. ${zl(-f.end)}`]
    : f.end < 500 ? ["text-yellow-400", `Na styk: ok. ${zl(f.end)} na koniec miesiąca`]
    : ["text-green-500", `Powinno starczyć: ok. ${zl(f.end)} na koniec miesiąca`];
  return (<>
    <Card>
      <p className={`text-2xl font-black ${verdict[0]}`}>{verdict[1]}</p>
      <p className="text-xs text-[#8a8a8a] mt-2">Dane z banku do: {f.dataTo || "brak"}. To szacunek na podstawie poprzednich miesięcy.</p>
      {stale && <a className="text-sm font-bold text-yellow-400 underline" href="https://marcink0408-hue.github.io/ZESTAWIENIA/">Wgraj nowy wyciąg</a>}
      {f.fewData && <p className="text-xs text-yellow-400">Mniej niż 3 pełne miesiące historii – prognoza niepewna.</p>}
    </Card>
    <Card title="Wymaga uwagi">
      {urgent.length ? urgent.map((i) => <ItemRow key={i.key} item={i} />) : <p className="text-green-500">Nic pilnego w najbliższych 7 dniach.</p>}
      <Link to="/platnosci" className="text-sm underline text-[#8a8a8a]">Wszystkie płatności</Link>
    </Card>
    <Card title="Ten miesiąc">
      <p>Saldo wybranych kont: <b>{f.balanceNow === null ? "brak" : zl(f.balanceNow)}</b></p>
      <p>Wydane: <b>{zl(f.spent)}</b> <span className="text-[#8a8a8a]">(typowo do tego dnia {zl(f.typicalSpent)})</span></p>
      <details className="mt-2 text-sm text-[#8a8a8a]"><summary>Jak to policzono</summary>
        <p>Saldo {f.balanceNow === null ? "–" : zl(f.balanceNow)} + oczekiwana wypłata {zl(f.expectedPay)} − niezapłacone {zl(f.unpaid)} + typowe pozostałe przepływy {zl(f.otherFlow)}</p>
        {balances.map((b) => (
          <label key={b.account} className="flex gap-2 mt-1">
            <input type="checkbox" checked={!skipped.includes(b.account)} onChange={() => toggle(b.account)} />
            {b.account}: {zl(b.balance)} ({b.date})
          </label>
        ))}
      </details>
    </Card>
  </>);
}
