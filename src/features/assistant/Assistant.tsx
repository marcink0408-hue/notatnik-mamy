import { useState, useCallback, useEffect, useMemo } from "react";
import { dbService } from "../../services/database";
import { askAi, type AiConfig } from "../../services/ai";
import { formatPLN } from "../../utils/format";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import { useRealtime } from "../../hooks/useRealtime";
import { type AppNote, type AppReceipt, type AppDocument, type AppMedia, type AppIncome } from "../../services/database";

export default function Assistant({ user }: { user: any }) {
  const [config, setConfig] = useState<AiConfig>({ provider: "", apiKey: "", model: "", endpoint: "" });
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Rzeczywisty stan połączenia (nie sztucznie ustawiane online = true).
  const [online, setOnline] = useState(
    typeof navigator !== "undefined" && navigator.onLine
  );

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  const notes = useRealtime<AppNote>("notes");
  const receipts = useRealtime<AppReceipt>("receipts");
  const documents = useRealtime<AppDocument>("documents");
  const media = useRealtime<AppMedia>("media");
  const income = useRealtime<AppIncome>("income");

  const context = useMemo(
    () =>
      useMemoBuildContext(
        notes.data,
        receipts.data,
        documents.data,
        media.data,
        income.data
      ),
    [notes.data, receipts.data, documents.data, media.data, income.data]
  );

  const handleConfigChange = useCallback((key: keyof AiConfig, value: string) => {
    setConfig({ ...config, [key]: value });
  }, [config]);

  const saveConfig = useCallback(async () => {
    await dbService.set("settings", "ai", {
      aiProvider: config.provider,
      aiApiKey: config.apiKey,
      aiModel: config.model,
      aiEndpoint: config.endpoint,
    });
  }, [config]);

  const handleAsk = useCallback(async () => {
    if (!question.trim()) return;
    if (!config.apiKey || !config.endpoint) {
      setError("Skonfiguruj AI w ustawieniach (endpoint i klucz API).");
      return;
    }
    if (!online) {
      setError("Brak połączenia z internetem.");
      return;
    }
    setLoading(true);
    setError(null);
    setAnswer("Myślę…");
    try {
      const res = await askAi(config, question, context);
      setAnswer(res);
    } catch (err: any) {
      setError(err?.message || "Błąd podczas komunikacji z AI.");
      setAnswer("");
    } finally {
      setLoading(false);
    }
  }, [question, config, context]);

  const handleClear = () => {
    setQuestion("");
    setAnswer("");
    setError(null);
  };

  return (
    <div className="bg-white rounded-2xl border-2 border-[#FFD599] shadow-[0_6px_0_#FFD599] overflow-hidden">
      <div className="bg-gradient-to-r from-[#F8BBD0] to-[#F48FB1] px-6 py-4">
        <h3 className="font-head font-black text-[#880E4F] text-lg flex items-center gap-2">Asystent AI</h3>
        <p className="text-xs text-[#4A2270] mt-1 opacity-90">
          Skonfiguruj dostawcę i zadawaj pytania o swoje dane. Klucz jest przechowywany tylko w Twoim koncie.
        </p>
      </div>
      <div className="p-6">
        <div className="space-y-4 mb-6">
          <div className="text-xs font-head font-bold text-[#8E6BC2] uppercase mb-2">Konfiguracja AI</div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <select value={config.provider} onChange={(e) => handleConfigChange("provider", e.target.value)} className="w-full px-3 py-2 rounded-xl border-2 border-[#FFD599] bg-[#FFF8E1] text-[#5B2C8E] text-xs font-head">
              <option value="openai">OpenAI</option>
              <option value="openrouter">OpenRouter</option>
              <option value="gemini">Gemini</option>
            </select>
            <Input label="Endpoint API" value={config.endpoint} onChange={(e) => handleConfigChange("endpoint", e.target.value)} placeholder="https://..." />
            <Input label="Model" value={config.model} onChange={(e) => handleConfigChange("model", e.target.value)} placeholder="gpt-4o-mini" />
            <Button variant="outline" size="sm" onClick={saveConfig} disabled={!online}>Zapisz konfigurację</Button>
          </div>
          <Input label="Klucz API" type="password" value={config.apiKey} onChange={(e) => handleConfigChange("apiKey", e.target.value)} placeholder="sk-..." />
        </div>

        <div className="border border-[#FFD599] rounded-xl bg-[#FFF8E1] p-4 max-h-96 overflow-y-auto">
          {answer && (
            <div className="mb-4">
              <div className="text-xs font-head font-bold text-[#880E4F] mb-1 uppercase">Odpowiedź:</div>
              <div className="text-[#5B2C8E] text-sm whitespace-pre-wrap break-words">{answer}</div>
            </div>
          )}
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-[#FEE2E2] border border-[#F87171] text-[#991B1B] text-sm">{error}</div>
          )}
        </div>

        <div className="mt-6 flex gap-3">
          <Input
            label="Twoje pytanie"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="np. Ile wydaliśmy na jedzenie w tym miesiącu?"
            className="flex-1"
          />
          <Button variant="primary" onClick={handleAsk} disabled={loading || !question.trim() || !online}>
            {loading ? "Myślę…" : "Zapytaj AI"}
          </Button>
          <Button variant="ghost" size="sm" onClick={handleClear}>Wyczyść</Button>
        </div>
        <div className="mt-3 text-[10px] text-[#C49DD9] font-head uppercase">
          Konfiguracja jest zapisywana w Firebase i dostępna po ponownym zalogowaniu.
        </div>
      </div>
    </div>
  );
}

function useMemoBuildContext(
  notes: AppNote[],
  receipts: AppReceipt[],
  documents: AppDocument[],
  media: AppMedia[],
  income: AppIncome[]
): string {
  const parts: string[] = [];
  if (notes.length) parts.push("NOTATKI:\n" + notes.slice(-20).map((n) => `- [${n.createdAt}] ${n.text} (${n.category})`).join("\n"));
  if (receipts.length) parts.push("PARAGONY:\n" + receipts.slice(-20).map((r) => `- [${r.date}] ${r.store}: ${formatPLN(r.total)} (${r.category})`).join("\n"));
  if (income.length) parts.push("PRZYCHODY:\n" + income.slice(-20).map((i) => `- [${i.date}] ${i.source}: +${formatPLN(i.amount)}`).join("\n"));
  if (media.length) parts.push("MEDIA:\n" + media.slice(-20).map((m) => `- [${m.date}] ${m.type}: ${formatPLN(m.amount)}`).join("\n"));
  if (documents.length) parts.push("DOKUMENTY:\n" + documents.slice(-20).map((d) => `- [${d.date}] ${d.name} (${d.type})${d.warrantyEnd ? ", gwarancja do: " + d.warrantyEnd : ""}`).join("\n"));
  return parts.length ? parts.join("\n\n") : "(brak danych)";
}
