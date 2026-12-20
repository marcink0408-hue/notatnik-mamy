// Notatnik Mamy – kontrola matematyczna pozycji paragonu i rozpoznawanie sumy.
// Sprawdza czy ilość × cena jednostkowa = wartość, sugeruje korekty, nie nadpisuje bez oznaczenia.

import type { ReceiptItemOcr, ReceiptHeaderOcr } from "./receiptTypes";

/**
 * Zaokrąglenie do groszy (2 miejsca po przecinku).
 */
function roundGrosz(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Sprawdza pozycję: czy ilość × cena = wartość (z tolerancją groszową).
 * Zwraca obiekt z informacją o zgodności i ewentualną propozycją korekty.
 */
export function verifyLineItem(item: ReceiptItemOcr): {
  zgodna: boolean;
  obliczonaWartość: number;
  roznica: number;
  korektaSugerowana?: number;
} {
  const obliczona = roundGrosz(item.ilość * item.cena);
  const roznica = Math.abs(obliczona - item.wartość);
  const zgodna = roznica <= 0.01; // tolerancja 1 grosz

  return {
    zgodna,
    obliczonaWartość: obliczona,
    roznica,
    ...(!zgodna && { korektaSugerowana: obliczona }),
  };
}

/**
 * Przetwarza wszystkie pozycje paragonu – weryfikuje każdą, oznacza skorygowane,
 * zachowuje oryginalny odczyt OCR do wglądu.
 */
export function verifyReceiptItems(items: ReceiptItemOcr[]): ReceiptItemOcr[] {
  return items.map((item) => {
    const verification = verifyLineItem(item);

    if (!verification.zgodna && verification.korektaSugerowana !== undefined) {
      return {
        ...item,
        skorygowana: true,
        korektaWartość: verification.korektaSugerowana,
        needsReview: true,
        pewność: "niska",
      };
    }

    return item;
  });
}

/**
 * Wykrywa sumę paragonu z nagłówka (SUMA PLN, DO ZAPŁATY, RAZEM, SUMA).
 * Już wyekstrahowana w parserze, ta funkcja służy do dodatkowej walidacji.
 */
export function detectTotalFromHeader(header: ReceiptHeaderOcr): number | null {
  return header.suma ?? null;
}

/**
 * Porównuje sumę pozycji z sumą paragonu i zwraca różnicę.
 * Nie nadpisuje automatycznie sumy z paragonu.
 */
export function compareSums(
  items: ReceiptItemOcr[],
  sumaParagonu: number | null
): {
  sumaPozycji: number;
  sumaParagonu: number | null;
  różnica: number | null;
  zgodna: boolean;
} {
  const sumaPozycji = items.reduce((a, it) => a + it.wartość, 0);
  const różnica = sumaParagonu != null ? Math.abs(sumaPozycji - sumaParagonu) : null;
  const zgodna = sumaParagonu != null ? różnica! <= Math.max(0.02, sumaParagonu * 0.02) : false;

  return { sumaPozycji, sumaParagonu, różnica, zgodna };
}