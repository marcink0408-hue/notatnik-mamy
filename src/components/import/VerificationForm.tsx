import { useState, useCallback, useEffect } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { ReceiptOcrResult, DocumentCategory } from "@/services/ocr";
import { AlertCircle, CheckCircle2 } from "lucide-react";

const EXPENSE_CATEGORIES = ["Jedzenie", "Dom", "Transport", "Zdrowie", "Rozrywka", "Ubrania", "Rachunki", "Inne"];
const RECEIPT_CATEGORIES = ["Żywność", "Chemia i kosmetyki", "Dom i wyposażenie", "Rachunki i media", "Transport", "Zdrowie", "Dzieci i rodzina", "Ubrania", "Rozrywka", "Inne"];
const DOCUMENT_TYPES = ["Zakup i gwarancja", "Sprzęt AGD", "Sprzęt RTV", "Dokumenty domowe", "Dokumenty samochodowe", "Dokumenty rodzinne", "Dokumenty medyczne", "Umowy", "Inne"];
const BILL_TYPES = ["Prąd", "Gaz", "Woda", "Ogrzewanie", "Internet", "Telefon", "Inne"];
const INCOME_SOURCES = ["Wynagrodzenie", "Dodatkowe dochody", "Świadczenia", "Inne przychody"];

const TARGET_CATEGORIES: DocumentCategory[] = ["Wydatek", "Paragon", "Dokument", "Rachunek", "Przychód", "Oszczędność", "Dług"];

const CATEGORY_LABELS: Record<DocumentCategory, string> = {
  Wydatek: "Wydatek",
  Paragon: "Paragon",
  Dokument: "Dokument",
  Rachunek: "Rachunek",
  Przychód: "Przychód",
  Oszczędność: "Oszczędność",
  Dług: "Dług",
};

const COLLECTION_FOR: Record<DocumentCategory, string> = {
  Wydatek: "expenses",
  Paragon: "receipts",
  Dokument: "documents",
  Rachunek: "media",
  Przychód: "income",
  Oszczędność: "goals",
  Dług: "debts",
};

interface VerificationFormProps {
  isOpen: boolean;
  onClose: () => void;
  category: DocumentCategory | null;
  parsed: ReceiptOcrResult | null;
  rawText: string;
  file: File | null;
  dataUrl: string | null;
  keepAttachment: boolean;
  onCategoryChange: (cat: DocumentCategory) => void;
  onKeepAttachmentChange: (checked: boolean) => void;
  onSave: (values: { category: DocumentCategory; fields: Record<string, any>; keepAttachment: boolean }) => void;
  saving: boolean;
}

export function VerificationForm({
  isOpen,
  onClose,
  category,
  parsed,
  rawText,
  file,
  dataUrl,
  keepAttachment,
  onCategoryChange,
  onKeepAttachmentChange,
  onSave,
  saving,
}: VerificationFormProps) {
  const [values, setValues] = useState<Record<string, any>>({});
  const [categoryTouched, setCategoryTouched] = useState(false);

  const initValues = useCallback((cat: DocumentCategory) => {
    const base: Record<string, any> = { name: "", date: "", description: "", docCategory: "Inne" };
    const p = parsed;
    const firstLine = p?.store || "";
    const ocrDate = p?.date || "";
    const ocrTotal = p?.total != null ? p.total : p?.subtotal;

    switch (cat) {
      case "Wydatek":
        return { ...base, name: firstLine, amount: ocrTotal != null ? ocrTotal : 0, store: p?.store || "", expenseCategory: "Inne", description: ocrDescription(p), date: ocrDate };
      case "Paragon":
        return { ...base, store: p?.store || "", date: ocrDate, total: ocrTotal != null ? ocrTotal : 0, receiptCategory: "Inne", items: itemsToText(p?.items), description: ocrDescription(p) };
      case "Dokument":
        return { ...base, name: firstLine, docType: "Inne", date: ocrDate, amount: ocrTotal != null ? ocrTotal : 0, docCategory: "Inne", warrantyEnd: "", description: ocrDescription(p) };
      case "Rachunek":
        return { ...base, billType: "Prąd", supplier: p?.store || "", amount: ocrTotal != null ? ocrTotal : 0, date: ocrDate, periodFrom: "", periodTo: "", paymentDueDate: "", billCategory: "Rachunki i media", description: ocrDescription(p) };
      case "Przychód":
        return { ...base, source: "Wynagrodzenie", amount: ocrTotal != null ? ocrTotal : 0, date: ocrDate, incomeCategory: "Wynagrodzenie", description: ocrDescription(p) };
      case "Oszczędność":
        return { ...base, name: firstLine, targetAmount: ocrTotal != null ? ocrTotal : 0, savedAmount: 0, targetDate: ocrDate, description: ocrDescription(p) };
      case "Dług":
        return { ...base, name: firstLine, creditor: p?.store || "", totalAmount: ocrTotal != null ? ocrTotal : 0, remainingAmount: ocrTotal != null ? ocrTotal : 0, startDate: ocrDate, plannedEndDate: "", description: ocrDescription(p) };
    }
    return base;
  }, [parsed]);

  const setField = (key: string, value: any) => setValues((v) => ({ ...v, [key]: value }));
  const ocrDescription = (p: ReceiptOcrResult | null) => {
    if (!p) return "";
    const parts: string[] = [];
    if (p.nip) parts.push("NIP: " + p.nip);
    if (p.documentNumber) parts.push("Numer dokumentu: " + p.documentNumber);
    if (p.paymentMethod) parts.push("Płatność: " + p.paymentMethod);
    if (p.address) parts.push("Adres: " + p.address);
    if (p.time) parts.push("Godzina: " + p.time);
    return parts.join(" · ");
  };

  const itemsToText = (items: ReceiptOcrResult["items"] | undefined) => {
    if (!items?.length) return "";
    return items
      .map((it) => {
        const q = it.quantity != null ? it.quantity : "";
        const pr = it.unitPrice != null ? it.unitPrice : "";
        const tl = it.lineTotal != null ? it.lineTotal : "";
        return `- ${it.name} ${q} × ${pr} = ${tl} zł`;
      })
      .join("\n");
  };

  const fieldNeedsReview = (field: string) => {
    if (!parsed?.needsReview) return false;
    const map: Record<string, string[]> = {
      name: ["sprzedawcę (sklep)"],
      store: ["sprzedawcę (sklep)"],
      amount: ["sumę"],
      total: ["sumę"],
      date: ["datę"],
      nip: ["NIP"],
      documentNumber: ["numer dokumentu"],
      paymentMethod: ["metodę płatności"],
      items: ["pozycje"],
    };
    return map[field]?.some((f) => parsed.needsReview.includes(f)) ?? false;
  };

  const ConfBadge = ({ reviewed }: { reviewed?: boolean }) => (
    <span className="ml-2 px-2 py-0.5 rounded text-[10px] font-bold border">
      {reviewed
        ? <span className="text-[#f59e0b] border-[#f59e0b]/50 bg-[#3a2a1f]/40"><AlertCircle size={10} className="mr-1" /> do sprawdzenia</span>
        : <span className="text-[#22c55e] border-[#22c55e]/50 bg-[#1f2a1f]/40"><CheckCircle2 size={10} className="mr-1" /> odczytane</span>}
    </span>
  );

  useEffect(() => {
    if (category && !categoryTouched && Object.keys(values).length === 0) {
      setValues(initValues(category));
    }
  }, [category, categoryTouched, initValues]);

  const missingFields = useCallback((cat: DocumentCategory, v: Record<string, any>): string[] => {
    const miss: string[] = [];
    const req = (label: string, value: any) => {
      if (value === "" || value === null || value === undefined) miss.push(label);
      if (typeof value === "number" && !value) miss.push(label);
    };
    switch (cat) {
      case "Wydatek":
        req("Nazwa", v.name);
        req("Kwota", v.amount);
        req("Datę", v.date);
        break;
      case "Paragon":
        req("Sklep", v.store);
        req("Datę", v.date);
        break;
      case "Dokument":
        req("Nazwa", v.name);
        req("Datę", v.date);
        break;
      case "Rachunek":
        req("Kwotę", v.amount);
        req("Datę", v.date);
        break;
      case "Przychód":
        req("Źródło", v.source);
        req("Kwotę", v.amount);
        req("Datę", v.date);
        break;
      case "Oszczędność":
        req("Nazwa celu", v.name);
        req("Kwotę docelową", v.targetAmount);
        break;
      case "Dług":
        req("Nazwę zobowiązania", v.name);
        req("Kwotę całkowitą", v.totalAmount);
        break;
    }
    return miss;
  }, []);

  const handleSave = () => {
    if (!category) return;
    const miss = missingFields(category, values);
    if (miss.length) {
      alert("Uzupełnij wymagane pola: " + miss.join(", ") + ".");
      return;
    }
    onSave({ category, fields: values, keepAttachment });
  };
  const inputRow = (label: string, key: string, type?: string, selectOptions?: string[], selectValue?: string, rows?: number) => {
    const reviewed = fieldNeedsReview(key);
    return (
      <div className="space-y-1" key={label}>
        <div className="flex items-center gap-2">
          <label className="text-xs font-bold text-[#8a8a8a] uppercase tracking-wide">{label}</label>
          <ConfBadge reviewed={reviewed} />
        </div>
        {selectOptions ? (
          <select
            value={values[key] || selectValue}
            onChange={(e) => setField(key, e.target.value)}
            className="w-full px-4 py-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] font-bold outline-none focus:border-[#e61e1e]"
          >
            {selectOptions.map((o) => (
              <option key={o} value={o}>{o}</option>
            ))}
          </select>
        ) : (
          <Input label="" type={type} value={values[key] ?? ""} onChange={(e) => setField(key, e.target.value)} error={reviewed && !values[key]} rows={rows} />
        )}
      </div>
    );
  };

  const section = (title: string, children: React.ReactNode) => (
    <Card header={title} className="mb-4">
      <div className="p-4 space-y-3">{children}</div>
    </Card>
  );

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Weryfikacja rozpoznanych danych">
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-[#8a8a8a] uppercase">Proponowana kategoria</span>
          <select
            value={category || ""}
            onChange={(e) => {
              setCategoryTouched(true);
              onCategoryChange(e.target.value as DocumentCategory);
            }}
            className="w-full px-4 py-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] font-bold outline-none focus:border-[#e61e1e]"
          >
            {TARGET_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABELS[c]}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center justify-between gap-3 p-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e]">
          <div>
            <div className="text-xs text-[#8a8a8a]">{file?.name || "Brak załącznika"}</div>
            <div className="text-xs font-bold text-[#eaeaea]">{file ? ((file.size / 1024).toFixed(1) + " kB") : ""}</div>
          </div>
          <label className="flex items-center gap-2 text-xs cursor-pointer select-none">
            <input
              type="checkbox"
              checked={keepAttachment}
              onChange={(e) => onKeepAttachmentChange(e.target.checked)}
              className="rounded border-[#2a2a2a] bg-[#1e1e1e] text-[#e61e1e] focus:ring-[#e61e1e]"
            />
            Zachowaj załącznik w rekordzie
          </label>
        </div>

        {category === "Wydatek" && section("Wydatek", (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {inputRow("Nazwa", "name")}
              {inputRow("Kwota (PLN)", "amount", "number")}
            </div>
            {inputRow("Data", "date", "date")}
            {inputRow("Sklep", "store")}
            {inputRow("Kategoria", "expenseCategory", undefined, EXPENSE_CATEGORIES, "Inne")}
            {inputRow("Opis", "description", undefined, undefined, undefined, 3)}
          </>
        ))}
        {category === "Paragon" && section("Paragon", (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {inputRow("Sklep", "store")}
              {inputRow("Data", "date", "date")}
            </div>
            {inputRow("Suma (PLN)", "total", "number")}
            {inputRow("Kategoria", "receiptCategory", undefined, RECEIPT_CATEGORIES, "Inne")}
            {inputRow("Produkty (pozycje)", "items", undefined, undefined, undefined, 6)}
            {inputRow("Opis", "description", undefined, undefined, undefined, 3)}
          </>
        ))}
        {category === "Dokument" && section("Dokument", (
          <>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {inputRow("Nazwa dokumentu", "name")}
              {inputRow("Typ", "docType", undefined, DOCUMENT_TYPES, "Inne")}
              {inputRow("Data wystawienia", "date", "date")}
            </div>
            {inputRow("Kwota (PLN, opcjonalnie)", "amount", "number")}
            {inputRow("Kategoria", "docCategory", undefined, DOCUMENT_TYPES, "Inne")}
            {inputRow("Gwarancja do (opcjonalnie)", "warrantyEnd", "date")}
            {inputRow("Opis", "description", undefined, undefined, undefined, 3)}
          </>
        ))}
        {category === "Rachunek" && section("Rachunek", (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {inputRow("Typ", "billType", undefined, BILL_TYPES, "Prąd")}
              {inputRow("Dostawca", "supplier")}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {inputRow("Kwota (PLN)", "amount", "number")}
              {inputRow("Data wystawienia", "date", "date")}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {inputRow("Okres od (opcjonalnie)", "periodFrom", "date")}
              {inputRow("Okres do (opcjonalnie)", "periodTo", "date")}
              {inputRow("Termin płatności (opcjonalnie)", "paymentDueDate", "date")}
            </div>
            {inputRow("Kategoria", "billCategory", undefined, ["Rachunki i media", "Inne"], "Rachunki i media")}
            {inputRow("Opis", "description", undefined, undefined, undefined, 3)}
          </>
        ))}
        {category === "Przychód" && section("Przychód", (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {inputRow("Źródło", "source", undefined, INCOME_SOURCES, "Wynagrodzenie")}
              {inputRow("Kwota (PLN)", "amount", "number")}
            </div>
            {inputRow("Data", "date", "date")}
            {inputRow("Kategoria", "incomeCategory", undefined, INCOME_SOURCES, "Wynagrodzenie")}
            {inputRow("Opis", "description", undefined, undefined, undefined, 3)}
          </>
        ))}
        {category === "Oszczędność" && section("Oszczędność", (
          <>
            {inputRow("Nazwa celu", "name")}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {inputRow("Kwota docelowa (PLN)", "targetAmount", "number")}
              {inputRow("Kwota obecna (PLN)", "savedAmount", "number")}
            </div>
            {inputRow("Data realizacji (opcjonalnie)", "targetDate", "date")}
            {inputRow("Opis", "description", undefined, undefined, undefined, 3)}
          </>
        ))}
        {category === "Dług" && section("Dług", (
          <>
            {inputRow("Nazwa zobowiązania", "name")}
            {inputRow("Wierzyciel", "creditor")}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {inputRow("Kwota całkowita (PLN)", "totalAmount", "number")}
              {inputRow("Pozostało do spłaty (PLN)", "remainingAmount", "number")}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {inputRow("Data rozpoczęcia (opcjonalnie)", "startDate", "date")}
              {inputRow("Planowana spłata (opcjonalnie)", "plannedEndDate", "date")}
            </div>
            {inputRow("Opis", "description", undefined, undefined, undefined, 3)}
          </>
        ))}

        {parsed?.checks?.length && (
          <Card header="Kontrola odczytu" className="mb-4">
            <div className="p-3 space-y-2">
              {parsed.checks.map((c, i) => (
                <div key={i} className={`p-2 rounded-lg border text-xs ${c.ok ? "text-[#22c55e] border-[#22c55e]/30 bg-[#1f2a1f]/30" : "text-[#f59e0b] border-[#f59e0b]/30 bg-[#3a2a1f]/30"}`}>
                  {c.ok ? <CheckCircle2 size={12} className="mr-1.5" /> : <AlertCircle size={12} className="mr-1.5" />}
                  {c.message}
                </div>
              ))}
              {parsed.needsReview.length && (
                <div className="mt-2 text-xs text-[#f59e0b]">
                  <AlertCircle size={12} className="mr-1 inline" /> Pola do sprawdzenia: {parsed.needsReview.join(", ")}.
                </div>
              )}
            </div>
          </Card>
        )}

        <details className="group">
          <summary className="cursor-pointer text-xs font-bold text-[#8a8a8a] underline">Pokaż surowy odczyt OCR / tekst PDF</summary>
          <div className="mt-2 p-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-xs text-[#8a8a8a] max-h-60 overflow-y-auto font-mono">
            {rawText}
          </div>
        </details>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={onClose}>Anuluj</Button>
          <Button variant="primary" onClick={handleSave} disabled={saving}>
            {saving ? "Zapisywanie…" : "Zatwierdź i zapisz"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
