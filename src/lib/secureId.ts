// Notatnik Mamy – bezpieczne identyfikatory dla Firebase.
// Generuje deterministyczny SHA-256 (zapis szesnastkowy) z kanonicznej sygnatury.
// Identyfikator zawiera wyłącznie bezpieczne znaki [0-9a-f], bez kropki, #, $, [, ].
// Te same dane wejściowe zawsze dają ten sam identyfikator.

export async function generateSecureId(canonicalSignature: string): Promise<string> {
  const input = canonicalSignature || "";
  const encoder = new TextEncoder();
  const data = encoder.encode(input);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}