import { ReactNode } from "react";
import { useStore } from "@/lib/store";
import { Item, zl } from "./logic";

export const box = "bg-[#141414] border border-[#2a2a2a] rounded-xl p-4";
export const input = "w-full bg-[#1e1e1e] border border-[#2a2a2a] rounded-lg px-3 py-2 text-[#eaeaea]";
export const btn = "px-3 py-2 rounded-lg text-sm font-bold bg-[#1e1e1e] border border-[#2a2a2a]";
export const primary = "px-4 py-2 rounded-lg text-sm font-bold bg-[#e61e1e] text-white disabled:opacity-40";
export const Card = ({ title, children }: { title?: string; children: ReactNode }) => (
  <section className={box}>{title && <h2 className="font-black mb-3">{title}</h2>}{children}</section>
);
const COLOR: Record<string, string> = { "zapłacone": "text-green-500", "do zapłaty": "text-yellow-400", "po terminie": "text-red-500", "brak danych": "text-[#8a8a8a]" };

export function ItemRow({ item }: { item: Item }) {
  const { data, add, update } = useStore();
  const markPaid = async () => {
    if (item.source === "szablon") {
      const t: any = data.templates.find((x: any) => x.id === item.id);
      await update("templates", item.id!, { ["opłacone"]: { ...(t?.["opłacone"] || {}), [item.month]: true } } as any);
    } else if (item.source === "rata") {
      const o: any = data.obligations.find((x: any) => x.id === item.id);
      await update("obligations", item.id!, { harmonogram: o.harmonogram.map((i: any) => i.numer === item.no ? { ...i, status: "zapłacona" } : i) } as any);
    }
  };
  const track = (aktywny: boolean) => add("templates", {
    nazwa: item.name, sprzedawca: item.vendor, kwota: Math.round(item.amount * 100) / 100,
    okres: "miesiąc", ["dzieńPłatności"]: +item.due.slice(8), termin: item.due, aktywny,
  } as any);
  return (
    <div className="flex flex-wrap items-center gap-2 py-2 border-b border-[#2a2a2a] last:border-0">
      <div className="flex-1 min-w-[10rem]">
        <p className="font-bold">{item.name}</p>
        <p className="text-xs text-[#8a8a8a]">termin {item.due}{item.source === "wykryte" ? " · wykryte z historii" : ""}</p>
      </div>
      <div className="text-right">
        <p className="font-bold">{zl(item.amount)}</p>
        <p className={`text-xs font-bold ${COLOR[item.status]}`}>{item.status}</p>
      </div>
      {item.source === "wykryte" ? (<>
        <button className={btn} onClick={() => track(true)}>Śledź</button>
        <button className={btn} onClick={() => track(false)}>To nie rachunek</button>
      </>) : item.status !== "zapłacone" && <button className={btn} onClick={markPaid}>Zapłacone</button>}
    </div>
  );
}
