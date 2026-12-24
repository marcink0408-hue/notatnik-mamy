import { useState, useEffect, useCallback } from "react";
import { db, ref, onValue, off } from "../../services/firebase/database";
import { formatPLN } from "../../utils/format";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import Modal from "../../components/ui/Modal";
import Card from "../../components/ui/Card";

function normalizeFirebase<T = any>(data: any): T[] {
  if (data == null) return [];
  if (Array.isArray(data)) return data;
  if (typeof data === "object") {
    return Object.entries(data).map(([key, val]: [string, any]) => ({
      id: key,
      ...(typeof val === "object" && val != null ? val : {}),
    }));
  }
  return [];
}

interface BankRule {
  id: string;
  cat: string;
  patterns: string[];
  [key: string]: any;
}

interface BankContractor {
  id: string;
  name: string;
  count?: number;
  sum?: number;
  categories?: string[];
  [key: string]: any;
}

export default function BankRegulyPage() {
  const [rules, setRules] = useState<BankRule[]>([]);
  const [contractors, setContractors] = useState<BankContractor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalType, setModalType] = useState<"rule" | "contractor" | null>(null);
  const [modalItem, setModalItem] = useState<any>(null);

  useEffect(() => {
    setLoading(true);
    const rulesRef = ref(db, "notatnik_mamy/bank_data/rules");
    const contractorsRef = ref(db, "notatnik_mamy/bank_data/contractors");

    const unsubRules = onValue(rulesRef, (snapshot) => {
      try {
        const raw = snapshot.val();
        let normalized: BankRule[] = [];
        if (raw && typeof raw === "object") {
          Object.entries(raw).forEach(([subKey, subVal]: [string, any]) => {
            if (subVal && typeof subVal === "object" && !Array.isArray(subVal)) {
              const arr = normalizeFirebase(subVal);
              normalized = normalized.concat(arr.map((r) => ({ ...r, ruleType: subKey })));
            }
          });
        }
        setRules(normalized);
      } catch (e: any) {
        console.error("Błąd przetwarzania reguł bankowych:", e);
        setRules([]);
      }
    });

    const unsubContractors = onValue(contractorsRef, (snapshot) => {
      try {
        const raw = snapshot.val();
        const normalized = normalizeFirebase<BankContractor>(raw);
        setContractors(normalized);
      } catch (e: any) {
        console.error("Błąd przetwarzania kontrahentów:", e);
        setContractors([]);
      }
    });

    return () => {
      unsubRules();
      unsubContractors();
      setLoading(false);
    };
  }, []);

  const handleOpenModal = (type: "rule" | "contractor", item: any | null = null) => {
    setModalType(type);
    setModalItem(item);
    setModalOpen(true);
  };

  const handleCloseModal = () => {
    setModalOpen(false);
    setModalType(null);
    setModalItem(null);
  };

  const groupedRules = rules.reduce((acc: Record<string, BankRule[]>, r) => {
    const cat = r.cat || "Inne";
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(r);
    return acc;
  }, {});

  return (
    <div className="space-y-lg flex-col gap-lg">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-md">
        <div>
          <h2 className="font-head font-black text-2xl text-primary">Reguły bankowe</h2>
          <p className="text-muted text-sm">Klasyfikacja transakcji i kontrahenci z Firebase</p>
        </div>
        <div className="flex gap-xs">
          <Button variant="outline" onClick={() => handleOpenModal("rule", null)}>+ Reguła</Button>
          <Button variant="outline" onClick={() => handleOpenModal("contractor", null)}>+ Kontrahent</Button>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-lg text-muted text-sm">Ładowanie reguł z Firebase…</div>
      ) : error ? (
        <div className="text-center py-lg text-error text-sm">{error}</div>
      ) : (
        <>
          <div className="bg-card rounded-xl border border-color shadow-card overflow-hidden">
            <div className="p-md border-b border-color">
              <h3 className="font-head font-semibold text-sm text-primary">Kontrahenci ({contractors.length})</h3>
            </div>
            <div className="p-md">
              {contractors.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm border-collapse">
                    <thead>
                      <tr className="border-b border-color">
                        <th className="pb-xs text-muted font-head">Nazwa</th>
                        <th className="pb-xs text-muted font-head">Kategorie</th>
                        <th className="pb-xs text-muted font-head text-right">Liczba</th>
                        <th className="pb-xs text-muted font-head text-right">Suma</th>
                      </tr>
                    </thead>
                    <tbody>
                      {contractors.map((c) => (
                        <tr key={c.id} className="border-b border-color/50">
                          <td className="py-xs font-body">{c.name}</td>
                          <td className="py-xs text-muted text-xs">{Array.isArray(c.categories) ? c.categories.join(", ") : "-"}</td>
                          <td className="py-xs text-muted text-right">{c.count || 0}</td>
                          <td className="py-xs text-muted text-right">{formatPLN(c.sum || 0)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="text-center py-lg text-muted text-sm">Brak kontrahentów</div>
              )}
            </div>
          </div>

          <div className="bg-card rounded-xl border border-color shadow-card overflow-hidden">
            <div className="p-md border-b border-color">
              <h3 className="font-head font-semibold text-sm text-primary">Reguły klasyfikacji</h3>
            </div>
            <div className="p-md">
              {Object.keys(groupedRules).length ? (
                <div className="space-y-md">
                  {Object.entries(groupedRules).map(([cat, catRules]) => (
                    <div key={cat} className="mb-md">
                      <h4 className="font-head font-bold text-sm text-primary mb-xs">{cat}</h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-xs">
                        {catRules.map((r) => (
                          <div key={r.id} className="p-xs rounded-lg border border-color bg-[#f8fafc]">
                            <div className="text-xs font-body truncate">{r.patterns?.[0] || "brak wzorca"}</div>
                            <div className="text-xs text-muted mt-xs">
                              {r.patterns?.length ? r.patterns.length + " wzorzec" + (r.patterns.length > 1 ? "y" : "") : "0"}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-lg text-muted text-sm">Brak reguł</div>
              )}
            </div>
          </div>
        </>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={handleCloseModal}
        title={modalType === "rule" ? (modalItem ? "Edytuj regułę" : "Nowa reguła") : modalType === "contractor" ? (modalItem ? "Edytuj kontrahenta" : "Nowy kontrahent") : ""}
      >
        <div className="space-y-4">
          {modalType && modalItem !== null ? (
            <div className="text-sm text-muted">
              {modalType === "rule" ? `Reguła: ${modalItem.cat || "nieznana"}` : `Kontrahent: ${modalItem.name || "nieznany"}`}
            </div>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={handleCloseModal}>
              Anuluj
            </Button>
            <Button variant="primary" onClick={handleCloseModal}>
              Zamknij
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}