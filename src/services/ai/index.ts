export interface AiConfig {
  provider: string;
  apiKey: string;
  model: string;
  endpoint: string;
}

export async function askAi(
  config: AiConfig,
  question: string,
  context: string
): Promise<string> {
  if (!config.apiKey || !config.endpoint) {
    throw new Error("AI nie jest skonfigurowane. Uzupełnij dane w ustawieniach.");
  }

  const body = {
    model: config.model,
    temperature: 0.3,
    messages: [
      {
        role: "system",
        content:
          "Jesteś asystentem rodziny. Odpowiadasz po polsku, zwięźle i pomocnie. Jeśli nie masz wystarczających danych, napisz o tym jasno.",
      },
      { role: "user", content: `DANE:\n${context}\n\nPYTANIE: ${question}` },
    ],
  };

  const response = await fetch(config.endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw new Error(`Błąd AI: HTTP ${response.status}`);
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content ?? JSON.stringify(data);
}
