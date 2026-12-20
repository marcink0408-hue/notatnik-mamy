import { useState, useCallback, useEffect } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { AlertCircle, CheckCircle2, Loader2, RotateCcw, Image as ImgIcon, FileText } from "lucide-react";
import { formatPLN } from "@/utils/format";
import type { ParsedField, ParserResult } from "@/lib/parsers/base";
import type { ImportDocumentType } from "./DocumentTypeSelector";
import { useStore } from "@/lib/store";
import type { ProductAlias, TransactionStatus } from "@/lib/types";
import { applyAlias, createAlias } from "@/lib/aliases";
import { validateDocument, REQUIRED_BY_TYPE } from "@/lib/validation";
import { redactText, redactRecord } from "@/lib/redact";

export interface PendingDocument {
  index: number;
  file: File;
  dataUrl: string | null;
  docType: ImportDocumentType;
  ocrText: string;
  parserResult: ParserResult;
  status: "pending" | "verified" | "error";
  error?: string;
}

type FieldEditorProps = {
  label: string;
  value: string;
  onChange: (v: string) => void;
  pewność?: "wysoka" | "średnia" | "niska";
  wymagaUwagi?: boolean;
  type?: string;
  rows?: number;
  selectOptions?: string[];
  selectValue?: string;
};

function FieldEditor({ label, value, onChange, pewność, wymagaUwagi, type, rows, selectOptions }: FieldEditorProps) {
  const needsReview = pewność === "niska" || wymagaUwagi || value === "";
  return (
    <div className="space-y-1">
      <div className="flex items-center gap-2">
        <label className="text-xs font-bold text-[#8a8a8a] uppercase tracking-wide">{label}</label>
        {needsReview && (
          <span className="text-[10px] px-1.5 py-0.5 rounded border border-[#f59e0b]/50 text-[#fbbf24] bg-[#3a2a1f]/40">
            <AlertCircle size={10} className="mr-1" /> sprawdź
          </span>
        )}
        {!needsReview && (
          <span className="text-[10px] px-1.5 py-0.5 rounded border border-[#22c55e]/50 text-[#22c55e] bg-[#1f2a1f]/40">
            <CheckCircle2 size={10} className="mr-1" /> odczytane
          </span>
        )}
      </div>
      {selectOptions ? (
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={`w-full px-4 py-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] font-bold outline-none focus:border-[#e61e1e] ${needsReview ? "border-[#f59e0b] bg-[#3a2a1f]/40" : ""}`}
        >
          {selectOptions.map((o) => (
            <option key={o} value={o}>{o}</option>
          ))}
        </select>
      ) : (
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          rows={rows || 1}
          className={`w-full px-4 py-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-[#eaeaea] font-bold outline-none focus:border-[#e61e1e] ${needsReview ? "border-[#f59e0b] bg-[#3a2a1f]/40" : ""} ${rows ? "h-24" : ""}`}
        />
      )}
    </div>
  );
}

const EXPENSE_CATEGORIES = ["Spożywcze", "Chemia i kosmetyki", "Elektronika", "Odzież", "Paliwo", "Leki", "Opłaty mieszkaniowe", "Media", "Rozrywka", "Inne"];
const DOCUMENT_TYPES = ["Zakup i gwarancja", "Sprzęt AGD", "Sprzęt RTV", "Dokumenty domowe", "Dokumenty samochodowe", "Dokumenty rodzinne", "Dokumenty medyczne", "Umowy", "Inne"];
const BILL_TYPES = ["Prąd", "Gaz", "Woda", "Ogrzewanie", "Internet", "Telefon", "Inne"];
const INCOME_SOURCES = ["Wynagrodzenie", "Dodatkowe dochody", "Świadczenia", "Inne przychody"];

function fieldValue(p: ParsedField | null | undefined): string {
  if (!p || p.value == null) return "";
  return String(p.value);
}

function fieldNeedsReview(p: ParsedField | null | undefined): boolean {
  if (!p) return true;
  return p.pewność === "niska";
}

function initValuesForType(docType: ImportDocumentType, pr: ParserResult): Record<string, string> {
  const p = (key: string) => pr.pola[key];
  const base: Record<string, string> = { name: "", date: "", description: "", docCategory: "Inne", docType: "Inne" };

  switch (docType) {
    case "Paragon sklepowy":
      return {
        ...base,
        store: fieldValue(p("sprzedawca")) || "",
        date: fieldValue(p("data")) || "",
        total: fieldValue(p("kwota")) || "",
        nip: fieldValue(p("nip")) || "",
        numerDokumentu: fieldValue(p("numerDokumentu")) || "",
        receiptCategory: "Inne",
        items: itemsToText(p("pozycje")),
        description: pr.surowyTekst || "",
      };
    case "Faktura/rachunek":
      return {
        ...base,
        billType: "Prąd",
        supplier: fieldValue(p("dostawca")) || fieldValue(p("sprzedawca")) || "",
        date: fieldValue(p("data")) || "",
        amount: fieldValue(p("kwota")) || "",
        nip: fieldValue(p("nip")) || "",
        numerDokumentu: fieldValue(p("numerDokumentu")) || "",
        terminPłatności: fieldValue(p("terminPłatności")) || "",
        billCategory: "Rachunki i media",
        description: pr.surowyTekst || "",
      };
    case "Pasek wypłaty":
      return {
        ...base,
        pracodawca: fieldValue(p("pracodawca")) || "",
        date: fieldValue(p("data")) || "",
        amount: fieldValue(p("kwota")) || "",
        kwotaNetto: fieldValue(p("kwotaNetto")) || "",
        incomeCategory: "Wynagrodzenie",
        description: pr.surowyTekst || "",
      };
    case "Gwarancja/dowód zakupu":
      return {
        ...base,
        produkt: fieldValue(p("produkt")) || "",
        sklep: fieldValue(p("sklep")) || "",
        dateZakupu: fieldValue(p("dataZakupu")) || "",
        okresMiesięcy: fieldValue(p("okresMiesięcy")) || "",
        description: pr.surowyTekst || "",
      };
    case "Umowa":
      return {
        ...base,
        nazwa: fieldValue(p("nazwa")) || "",
        date: fieldValue(p("data")) || "",
        dataKońca: fieldValue(p("dataKońca")) || "",
        description: pr.surowyTekst || "",
      };
    case "Kredyt/harmonogram rat":
      return {
        ...base,
        nazwa: fieldValue(p("nazwa")) || "",
        kwotaRaty: fieldValue(p("kwotaRaty")) || "",
        liczbaRat: fieldValue(p("liczbaRat")) || "",
        date: fieldValue(p("data")) || "",
        oprocentowanie: fieldValue(p("oprocentowanie")) || "",
        description: pr.surowyTekst || "",
      };
    case "Zakup internetowy":
      return {
        ...base,
        nazwa: fieldValue(p("nazwa")) || "",
        sklep: fieldValue(p("sklep")) || "",
        date: fieldValue(p("data")) || "",
        kwota: fieldValue(p("kwota")) || "",
        numerZamówienia: fieldValue(p("numerZamówienia")) || "",
        description: pr.surowyTekst || "",
      };
  }
  return base;
}

function itemsToText(p: ParsedField | null | undefined): string {
  if (!p || !p.value || !Array.isArray(p.value)) return "";
  const items = p.value as Array<{ nazwa?: string; name?: string; ilość?: number; quantity?: number; cena?: number; unitPrice?: number; kategoria?: string }>;
  return items
    .map((it) => {
      const q = it.ilość ?? it.quantity ?? "";
      const pr = it.cena ?? it.unitPrice ?? "";
      return `- ${it.nazwa ?? it.name ?? ""} ${q} × ${pr}`;
    })
    .join("\n");
}

export interface DocumentVerificationModalProps {
  isOpen: boolean;
  onClose: () => void;
  document: PendingDocument;
  aliases: ProductAlias[];
  onSave: (entry: any, docType: ImportDocumentType, aliasesToSave?: Partial<ProductAlias>[]) => void;
  saving: boolean;
}

export function DocumentVerificationModal({ isOpen, onClose, document, aliases, onSave, saving }: DocumentVerificationModalProps) {
  const { add } = useStore();
  const [values, setValues] = useState<Record<string, string>>({});
  const [initialized, setInitialized] = useState(false);
  const [rememberCorrection, setRememberCorrection] = useState(true);

  useEffect(() => {
    if (isOpen && document && !initialized) {
      const base = initValuesForType(document.docType, document.parserResult);

      // Stosuj zapamiętane aliasy do pól name/store/produkt
      const applyTo = (key: string, tekst: string) => {
        if (!tekst) return tekst;
        const matched = applyAlias(tekst, aliases);
        if (matched.automatycznie) {
          setValues((v) => ({ ...v, [key]: matched.nazwa, [key + "_auto"]: "true" }));
          return matched.nazwa;
        }
        return tekst;
      };

      const withAliases: Record<string, string> = { ...base };
      if (base.store) withAliases.store = applyTo("store", base.store);
      if (base.produkt) withAliases.produkt = applyTo("produkt", base.produkt);
      if (base.nazwa) withAliases.nazwa = applyTo("nazwa", base.nazwa);
      if (base.supplier) withAliases.supplier = applyTo("supplier", base.supplier);
      if (base.pracodawca) withAliases.pracodawca = applyTo("pracodawca", base.pracodawca);
      if (base.sklep) withAliases.sklep = applyTo("sklep", base.sklep);

      setValues(withAliases);
      setInitialized(true);
    }
  }, [isOpen, document, aliases, initialized]);

  const setField = useCallback((key: string, value: string) => {
    setValues((v) => ({ ...v, [key]: value, [key + "_auto"]: undefined }));
  }, []);

  const handleSave = useCallback(() => {
    const aliasesToSave: Partial<ProductAlias>[] = [];
    if (rememberCorrection) {
      const addAliasIfChanged = (rozpoznany: string, poprawiona: string, kategoria: string, sprzedawca?: string) => {
        if (!rozpoznany || !poprawiona) return;
        const normRoz = rozpoznany.toLowerCase().replace(/[^a-z0-9]/g, "");
        const normPop = poprawiona.toLowerCase().replace(/[^a-z0-9]/g, "");
        if (normRoz !== normPop) {
          aliasesToSave.push(createAlias(rozpoznany, poprawiona, kategoria, sprzedawca, false));
        }
      };

      const docType = document.docType;
      if (docType === "Paragon sklepowy" && values.store) {
        addAliasIfChanged(values.store, values.store, values.receiptCategory || "Inne");
      }
      if (docType === "Faktura/rachunek" && values.supplier) {
        addAliasIfChanged(values.supplier, values.supplier, values.billCategory || "Inne");
      }
      if (docType === "Pasek wypłaty" && values.pracodawca) {
        addAliasIfChanged(values.pracodawca, values.pracodawca, "Wynagrodzenie");
      }
      if (docType === "Gwarancja/dowód zakupu" && values.produkt && values.sklep) {
        addAliasIfChanged(values.produkt, values.produkt, values.docCategory || "Inne", values.sklep);
      }
      if (docType === "Umowa" && values.nazwa) {
        addAliasIfChanged(values.nazwa, values.nazwa, values.docType || "Inne");
      }
      if (docType === "Kredyt/harmonogram rat" && values.nazwa) {
        addAliasIfChanged(values.nazwa, values.nazwa, "Inne");
      }
      if (docType === "Zakup internetowy" && values.nazwa && values.sklep) {
        addAliasIfChanged(values.nazwa, values.nazwa, "Inne", values.sklep);
      }
    }

    const entry = buildEntryFromFields(document.docType, values);

    // Walidacja wymaganych pól per typ dokumentu
    const walidacja = validateDocument(document.docType as any, entry);
    const status: TransactionStatus = walidacja.poprawne ? "potwierdzony" : "do_uzupelnienia";

    // Redakcja surowych danych OCR – nigdy nie zapisuj pełnego tekstu w bazie
    const polaRozpoznane = entry.polaRozpoznane || {};
    if (polaRozpoznane.surowyTekst) {
      polaRozpoznane.surowyTekst = redactText(polaRozpoznane.surowyTekst);
    }
    const entryZRedakcja = {
      ...entry,
      status,
      polaRozpoznane: redactRecord(polaRozpoznane),
    };

    // Dodaj informację o tym co zostanie wyłączone z obliczeń
    if (!walidacja.poprawne) {
      entryZRedakcja._wymagaUzupełnienia = walidacja.brakujące;
      entryZRedakcja._komunikatWalidacji = walidacja.komunikat;
    }

    onSave(entryZRedakcja, document.docType, aliasesToSave.length > 0 ? aliasesToSave : undefined);
  }, [document.docType, values, onSave, rememberCorrection, document, add]);

  const isImage = document.dataUrl && document.file.type.startsWith("image/");
  const isPdf = document.dataUrl && document.file.type === "application/pdf";

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Weryfikacja: ${document.file.name}`}>
      <div className="flex flex-col lg:flex-row gap-6 h-[80vh]">
        <div className="lg:w-1/3 flex flex-col gap-3">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-xs font-bold text-[#8a8a8a] uppercase">Podgląd dokumentu</span>
            <span className="text-[10px] text-[#8a8a8a]">{document.file.name}</span>
          </div>
          <div className="flex-1 rounded-xl border-2 border-[#2a2a2a] bg-[#1e1e1e] flex items-center justify-center overflow-hidden relative">
            {isImage && document.dataUrl && (
              <img src={document.dataUrl} alt="Podgląd" className="max-w-full max-h-full object-contain" />
            )}
            {isPdf && document.dataUrl && (
              <embed src={document.dataUrl} type="application/pdf" className="w-full h-full object-contain" />
            )}
            {!document.dataUrl && (
              <div className="p-4 text-center">
                {(isImage ? <ImgIcon size={32} className="text-[#8a8a8a] mx-auto mb-2" /> : <FileText size={32} className="text-[#8a8a8a] mx-auto mb-2" />)}
                <div className="text-xs text-[#8a8a8a]">Brak podglądu</div>
              </div>
            )}
          </div>
          <div className="text-xs text-[#8a8a8a] font-bold">{document.file.size > 0 ? ((document.file.size / 1024).toFixed(1) + " kB") : ""}</div>
        </div>

        <div className="flex-1 overflow-y-auto space-y-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-[#8a8a8a] uppercase">Typ dokumentu</span>
            <Badge variant="default">{document.docType}</Badge>
          </div>

          {document.docType === "Paragon sklepowy" && (
            <Card header="Paragon sklepowy" className="mb-4">
              <div className="p-4 space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <FieldEditor label="Sklep" key="store" value={values.store || ""} onChange={v => setField("store", v)} />
                  <FieldEditor label="Data" key="date" type="date" value={values.date || ""} onChange={v => setField("date", v)} />
                </div>
                <FieldEditor label="Suma (PLN)" key="total" type="number" value={values.total || ""} onChange={v => setField("total", v)} />
                <FieldEditor label="NIP" key="nip" value={values.nip || ""} onChange={v => setField("nip", v)} />
                <FieldEditor label="Numer dokumentu" key="numerDokumentu" value={values.numerDokumentu || ""} onChange={v => setField("numerDokumentu", v)} />
                <FieldEditor label="Kategoria" key="receiptCategory" selectOptions={EXPENSE_CATEGORIES} selectValue="Inne" value={values.receiptCategory || "Inne"} onChange={v => setField("receiptCategory", v)} />
                <FieldEditor label="Produkty (pozycje)" key="items" rows={6} value={values.items || ""} onChange={v => setField("items", v)} />
                <FieldEditor label="Opis" key="description" rows={3} value={values.description || ""} onChange={v => setField("description", v)} />
              </div>
            </Card>
          )}

          {document.docType === "Faktura/rachunek" && (
            <Card header="Faktura / rachunek" className="mb-4">
              <div className="p-4 space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <FieldEditor label="Typ" key="billType" selectOptions={BILL_TYPES} selectValue="Prąd" value={values.billType || "Prąd"} onChange={v => setField("billType", v)} />
                  <FieldEditor label="Dostawca" key="supplier" value={values.supplier || ""} onChange={v => setField("supplier", v)} />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <FieldEditor label="Kwota (PLN)" key="amount" type="number" value={values.amount || ""} onChange={v => setField("amount", v)} />
                  <FieldEditor label="Data wystawienia" key="date" type="date" value={values.date || ""} onChange={v => setField("date", v)} />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <FieldEditor label="NIP" key="nip" value={values.nip || ""} onChange={v => setField("nip", v)} />
                  <FieldEditor label="Numer dokumentu" key="numerDokumentu" value={values.numerDokumentu || ""} onChange={v => setField("numerDokumentu", v)} />
                  <FieldEditor label="Termin płatności" key="terminPłatności" type="date" value={values.terminPłatności || ""} onChange={v => setField("terminPłatności", v)} />
                </div>
                <FieldEditor label="Kategoria" key="billCategory" selectOptions={["Rachunki i media", "Inne"]} selectValue="Rachunki i media" value={values.billCategory || "Rachunki i media"} onChange={v => setField("billCategory", v)} />
                <FieldEditor label="Opis" key="description" rows={3} value={values.description || ""} onChange={v => setField("description", v)} />
              </div>
            </Card>
          )}

          {document.docType === "Pasek wypłaty" && (
            <Card header="Pasek wypłaty" className="mb-4">
              <div className="p-4 space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <FieldEditor label="Pracodawca" key="pracodawca" value={values.pracodawca || ""} onChange={v => setField("pracodawca", v)} />
                  <FieldEditor label="Data" key="date" type="date" value={values.date || ""} onChange={v => setField("date", v)} />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <FieldEditor label="Kwota (PLN)" key="amount" type="number" value={values.amount || ""} onChange={v => setField("amount", v)} />
                  <FieldEditor label="Kwota netto (PLN)" key="kwotaNetto" type="number" value={values.kwotaNetto || ""} onChange={v => setField("kwotaNetto", v)} />
                </div>
                <FieldEditor label="Kategoria" key="incomeCategory" selectOptions={INCOME_SOURCES} selectValue="Wynagrodzenie" value={values.incomeCategory || "Wynagrodzenie"} onChange={v => setField("incomeCategory", v)} />
                <FieldEditor label="Opis" key="description" rows={3} value={values.description || ""} onChange={v => setField("description", v)} />
              </div>
            </Card>
          )}

          {document.docType === "Gwarancja/dowód zakupu" && (
            <Card header="Gwarancja / dowód zakupu" className="mb-4">
              <div className="p-4 space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <FieldEditor label="Produkt" key="produkt" value={values.produkt || ""} onChange={v => setField("produkt", v)} />
                  <FieldEditor label="Sklep" key="sklep" value={values.sklep || ""} onChange={v => setField("sklep", v)} />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <FieldEditor label="Data zakupu" key="dateZakupu" type="date" value={values.dateZakupu || ""} onChange={v => setField("dateZakupu", v)} />
                  <FieldEditor label="Okres (miesiące)" key="okresMiesięcy" type="number" value={values.okresMiesięcy || ""} onChange={v => setField("okresMiesięcy", v)} />
                </div>
                <FieldEditor label="Kategoria" key="docCategory" selectOptions={DOCUMENT_TYPES} selectValue="Inne" value={values.docCategory || "Inne"} onChange={v => setField("docCategory", v)} />
                <FieldEditor label="Opis" key="description" rows={3} value={values.description || ""} onChange={v => setField("description", v)} />
              </div>
            </Card>
          )}

          {document.docType === "Umowa" && (
            <Card header="Umowa" className="mb-4">
              <div className="p-4 space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <FieldEditor label="Nazwa umowy" key="nazwa" value={values.nazwa || ""} onChange={v => setField("nazwa", v)} />
                  <FieldEditor label="Typ" key="docType" selectOptions={DOCUMENT_TYPES} selectValue="Inne" value={values.docType || "Inne"} onChange={v => setField("docType", v)} />
                  <FieldEditor label="Data wystawienia" key="date" type="date" value={values.date || ""} onChange={v => setField("date", v)} />
                </div>
                <FieldEditor label="Data końca umowy" key="dataKońca" type="date" value={values.dataKońca || ""} onChange={v => setField("dataKońca", v)} />
                <FieldEditor label="Opis" key="description" rows={3} value={values.description || ""} onChange={v => setField("description", v)} />
              </div>
            </Card>
          )}

          {document.docType === "Kredyt/harmonogram rat" && (
            <Card header="Kredyt / harmonogram rat" className="mb-4">
              <div className="p-4 space-y-3">
                <FieldEditor label="Nazwa zobowiązania" key="nazwa" value={values.nazwa || ""} onChange={v => setField("nazwa", v)} />
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <FieldEditor label="Kwota raty (PLN)" key="kwotaRaty" type="number" value={values.kwotaRaty || ""} onChange={v => setField("kwotaRaty", v)} />
                  <FieldEditor label="Liczba rat" key="liczbaRat" type="number" value={values.liczbaRat || ""} onChange={v => setField("liczbaRat", v)} />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <FieldEditor label="Data" key="date" type="date" value={values.date || ""} onChange={v => setField("date", v)} />
                  <FieldEditor label="Oprocentowanie (%)" key="oprocentowanie" type="text" value={values.oprocentowanie || ""} onChange={v => setField("oprocentowanie", v)} />
                </div>
                <FieldEditor label="Opis" key="description" rows={3} value={values.description || ""} onChange={v => setField("description", v)} />
              </div>
            </Card>
          )}

          {document.docType === "Zakup internetowy" && (
            <Card header="Zakup internetowy" className="mb-4">
              <div className="p-4 space-y-3">
                <FieldEditor label="Nazwa produktu" key="nazwa" value={values.nazwa || ""} onChange={v => setField("nazwa", v)} />
                <FieldEditor label="Sklep" key="sklep" value={values.sklep || ""} onChange={v => setField("sklep", v)} />
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <FieldEditor label="Data" key="date" type="date" value={values.date || ""} onChange={v => setField("date", v)} />
                  <FieldEditor label="Kwota (PLN)" key="kwota" type="number" value={values.kwota || ""} onChange={v => setField("kwota", v)} />
                </div>
                <FieldEditor label="Numer zamówienia" key="numerZamówienia" value={values.numerZamówienia || ""} onChange={v => setField("numerZamówienia", v)} />
                <FieldEditor label="Opis" key="description" rows={3} value={values.description || ""} onChange={v => setField("description", v)} />
              </div>
            </Card>
          )}

          {document.parserResult.wymagająUwagi.length > 0 && (
            <Card header="Pola wymagające uwagi" className="mb-4 border-[#f59e0b]/30 bg-[#3a2a1f]/30">
              <div className="p-3 space-y-1">
                {document.parserResult.wymagająUwagi.map((pole, i) => (
                  <div key={i} className="text-xs text-[#f59e0b]">
                    <AlertCircle size={12} className="mr-1 inline" /> {pole}
                  </div>
                ))}
              </div>
            </Card>
          )}

          <details className="group">
            <summary className="cursor-pointer text-xs font-bold text-[#8a8a8a] underline">Pokaż surowy odczyt OCR / tekst PDF</summary>
            <div className="mt-2 p-3 rounded-xl border border-[#2a2a2a] bg-[#1e1e1e] text-xs text-[#8a8a8a] max-h-60 overflow-y-auto font-mono">
              {document.ocrText}
            </div>
          </details>

          <div className="flex items-center justify-between gap-2 pt-4 border-t border-[#2a2a2a]/50 pt-4">
            <label className="flex items-center gap-2 text-xs cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberCorrection}
                onChange={(e) => setRememberCorrection(e.target.checked)}
                className="rounded border-[#2a2a2a] bg-[#1e1e1e] text-[#e61e1e] focus:ring-[#e61e1e]"
              />
              Zapamiętaj tę poprawkę dla kolejnych importów
            </label>
            <div className="flex gap-2">
              <Button variant="ghost" onClick={onClose}>Anuluj</Button>
              <Button variant="primary" onClick={handleSave} disabled={saving}>
                {saving ? "Zapisywanie…" : "Zatwierdź i zapisz"}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}

function buildEntryFromFields(docType: ImportDocumentType, v: Record<string, string>): any {
  const rok = v.date ? parseInt(v.date.slice(0, 4), 10) : new Date().getFullYear();
  const miesiąc = v.date ? parseInt(v.date.slice(5, 7), 10) : new Date().getMonth() + 1;

  switch (docType) {
    case "Paragon sklepowy":
      return {
        typ: "Paragon sklepowy",
        nazwaPliku: v.store || "Paragon",
        rok, miesiąc,
        sprzedawca: v.store,
        kategoria: v.receiptCategory || "Inne",
        polaRozpoznane: {
          total: v.total,
          items: v.items,
          date: v.date,
          nip: v.nip,
          numerDokumentu: v.numerDokumentu,
          description: v.description,
        },
        ocrConfidence: undefined,
      };
    case "Faktura/rachunek":
      return {
        data: v.date,
        kwota: Number(v.amount) || 0,
        kierunek: "wydatek",
        kategoria: v.billCategory || "Rachunki i media",
        sprzedawca: v.supplier || v.billType || "",
        kanał: "stacjonarny",
        status: "potwierdzony",
        opis: v.description || "",
      };
    case "Pasek wypłaty":
      return {
        data: v.date,
        kwota: Number(v.amount) || 0,
        kierunek: "przychód",
        kategoria: "Wynagrodzenie",
        sprzedawca: v.pracodawca || "Wynagrodzenie",
        kanał: "stacjonarny",
        status: "potwierdzony",
        opis: v.description || "",
      };
    case "Gwarancja/dowód zakupu":
      return {
        typ: "Gwarancja/dowód zakupu",
        nazwaPliku: v.produkt || "Gwarancja",
        rok, miesiąc,
        sprzedawca: v.sklep,
        kategoria: v.docCategory || "Inne",
        polaRozpoznane: {
          produkt: v.produkt,
          dataZakupu: v.dateZakupu,
          okresMiesięcy: v.okresMiesięcy,
          sklep: v.sklep,
          description: v.description,
        },
        ocrConfidence: undefined,
      };
    case "Umowa":
      return {
        typ: "Umowa",
        nazwaPliku: v.nazwa || "Umowa",
        rok, miesiąc,
        sprzedawca: "",
        kategoria: v.docType || "Inne",
        polaRozpoznane: {
          nazwa: v.nazwa,
          data: v.date,
          dataKońca: v.dataKońca,
          description: v.description,
        },
        ocrConfidence: undefined,
      };
    case "Kredyt/harmonogram rat":
      return {
        nazwa: v.nazwa,
        typ: "kredyt",
        kwotaRaty: Number(v.kwotaRaty) || 0,
        liczbaRat: parseInt(v.liczbaRat) || 1,
        pozostałeRat: parseInt(v.liczbaRat) || 1,
        dataKońca: v.date || "",
        saldo: Number(v.kwotaRaty) || 0,
        opis: v.description || "",
        harmonogram: [],
      };
    case "Zakup internetowy":
      return {
        typ: "Zakup internetowy",
        nazwaPliku: v.nazwa || "Zakup internetowy",
        rok, miesiąc,
        sprzedawca: v.sklep,
        kategoria: "Inne",
        polaRozpoznane: {
          nazwa: v.nazwa,
          data: v.date,
          kwota: v.kwota,
          numerZamówienia: v.numerZamówienia,
          description: v.description,
        },
        ocrConfidence: undefined,
      };
  }
  return {};
}