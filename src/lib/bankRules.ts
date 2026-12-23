// Notatnik Mamy – reguły klasyfikacji bankowej (przeniesione z ZESTAWIENIA)
// Źródła: rules.js, nowe rules uzupelnij.js, kontrahenci_eksport.json
// Kolejność i priorytety zachowane zgodnie z oryginałem.

import type { BankRule, PatternRule, ContractorEntry } from "./bankTypes";

// ==================== PERMANENT_RULES (z rules.js) ====================
export const DEFAULT_PERMANENT_RULES: Record<string, string> = {
  "NOVIA SPÓŁKA Z OGRANICZONĄ ODPOWIEDZIALNOŚCIĄ UL.PADEREWSKIEGO 34 CHORZÓW": "Wypłata",
  "NOVIA SPÓŁKA Z OGRANICZONĄ ODPOWIEDZIALNOŚCIĄ UL.PADEREWSKIEGO 34 41-500 CHORZÓW": "Wypłata",
  "JOANNA KOWALEWSKA": "Transfer rodzinny",
  "KOWALEWSKA JOANNA": "Transfer rodzinny",
  "JOANNA KOWALEWSKA UL.STRZELCÓW BYTOMSKICH 3A/1/5 PYSKOWICE": "Transfer rodzinny",
  "JOANNA KOWALEWSKA UL.STRZELCÓW BYTOMSKICH 3A/1/5 44-120 PYSKOWICE": "Transfer rodzinny",
  "JOANNA": "Transfer rodzinny",
  "MIKLAS MARTA DRZYMAŁY 6/2/6 PYSKOWICE": "Transfer rodzinny",
  "MIKLAS MARTA DRZYMAŁY 6/2/6 44-120 PYSKOWICE": "Transfer rodzinny",
  "SZCZERBA KATARZYNA UL DRZYMAŁY 6/2M6 44-120 PYSKOWICE": "Transfer rodzinny",
  "KATARZYNA SZCZERBA UL. DRZYMAŁY 6/2/6 44-120 PYSKOWICE PL": "Transfer rodzinny",
  "MARTA": "Transfer rodzinny",
  "SEBASTIAN MARTA": "Transfer rodzinny",
  "DZIUBECZEK": "Transfer rodzinny",
  "MAMA/1": "Transfer rodzinny",
  "JACEK KOWALEWSKI": "Transfer rodzinny",
  "FRYZJER": "Transfer rodzinny",
  "MOJ": "Transfer rodzinny",
  "KOWALEWSKI MARCIN PIOTR DRZYMAŁY 6/2/6 44-120 PYSKOWICE": "Transfer własny",
  "PRZELEW WŁASNY": "Transfer własny",
  "ING BANK SLASKI PL. PILSUDSKIEGO 1": "Transfer bankowy",
  "ING BANK SLASKI AL. NAJSWIETSZEJ MA CZESTOCHOWA": "Transfer bankowy",
  "ING BANK ŚLĄSKI S.A. UL.SOKOLSKA 34 KATOWICE": "Bank / Opłaty",
  "ING BANK ŚLĄSKI S.A. UL.SOKOLSKA 34 40-086 KATOWICE": "Bank / Opłaty",
  "XTB SPÓŁKA AKCYJNA PROSTA 67 WARSZAWA": "Inwestycje (XTB)",
  "XTB SPOLKA AKCYJNA": "Inwestycje (XTB)",
  "XTB.COM/PL UL. PROSTA 67 WARSZAWA": "Inwestycje (XTB)",
  "XTB.COM/PL": "Inwestycje (XTB)",
  "UNIQA EMERYTURA SFIO UNIQA EMERYTURA 2040 UL.CHŁODNA 51 WARSZAWA PL": "Emerytura",
  "NATIONALE-NEDERLANDEN DOBROWOLNY UL.TOPIEL 12 WARSZAWA;PL": "Emerytura",
  "SMART SAVER": "Smart Saver",
  "CITY MARCIN": "Spłata karty",
  "IWONA SZADKOWSKA 35525 PYSKOWICE": "Zakupy spożywcze",
  "KATARZYNA GNYP GLIWICE 44100 POL": "Do weryfikacji",
  "SLAWOMIR GRABOWSKI ZABRZE 41800 PO": "Do weryfikacji",
  "MONIKA SLUPSK POL": "Do weryfikacji",
  "PAYPRO S.A. PASTELOWA 8 POZNAN": "Transport",
  "PAYPRO S.A. UL. PASTELOWA 8 POZNAN": "Transport",
  "TERG SPÓŁKA AKCYJNA ZA DWORCEM 1D ZŁOTÓW": "RTV / AGD / Elektryka",
  "KOMORNIK SĄDOWY PIOTR WEISS ZABRZE UL. ROGOŹNICKA 2": "Opłaty / Prawo",
};

// ==================== PATTERN_RULES (z rules.js) ====================
export const DEFAULT_PATTERN_RULES: PatternRule[] = [
  { id: "p1", cat: "Smart Saver", patterns: ["SMART SAVER"], source: "default", createdAt: "", updatedAt: "" },
  { id: "p2", cat: "Wypłata", patterns: ["NOVIA"], source: "default", createdAt: "", updatedAt: "" },
  { id: "p3", cat: "Inwestycje (XTB)", patterns: ["XTB"], source: "default", createdAt: "", updatedAt: "" },
  { id: "p4", cat: "Emerytura", patterns: ["UNIQA EMERYTURA", "NATIONALE-NEDERLANDEN", "SFIO"], source: "default", createdAt: "", updatedAt: "" },
  { id: "p5", cat: "Zakupy online", patterns: ["ALLEGRO", "TEMU", "VINTED", "PAYU", "CASHBILL", "AMAZON", "EBAY", "MOONSHOT", "ANTHROPIC", "NUVEI", "STEAMPOWERED"], source: "default", createdAt: "", updatedAt: "" },
  { id: "p6", cat: "Zakupy spożywcze", patterns: ["IWONA SZADKOWSKA", "NETTO", "BIEDRONKA", "JMP S.A.", "ZABKA", "ŻABKA", "ALDI", "CARREFOUR", "AUCHAN", "PIEKARNIA MAX", "PIEKARNIA KATARZY", "SZUBRYT", "CUKIERNIA", "SKLEP SPOZYWCZY", "ODIDO", "RABAT", "KAPRYS", "SALONIK PRASOWY", "ALL AGD"], source: "default", createdAt: "", updatedAt: "" },
  { id: "p7", cat: "Drogeria / Zdrowie", patterns: ["ROSSMANN", "APTEKA", "GAB.DIAGN.", "PROFIWET", "STUDIO ZDROWIA", "FRYZJERSTWO", "LUX MED", "MEDICOVER", "DOZ"], source: "default", createdAt: "", updatedAt: "" },
  { id: "p8", cat: "Transport", patterns: ["ZARZĄD TRANSPORTU METROPO", "E-PODROZNIK", "INTERCITY", "ZBILETEM.PL", "PAYPRO"], source: "default", createdAt: "", updatedAt: "" },
  { id: "p9", cat: "Jedzenie na mieście", patterns: ["KFC", "MCDONALDS", "MARKET CHINSKI", "SZPROTKA"], source: "default", createdAt: "", updatedAt: "" },
  { id: "p10", cat: "Dom / Ubrania / Zwierzęta", patterns: ["PEPCO", "TEDI", "SINSAY", "KIK TEXTIL", "NEW YORKER", "OCHNIK", "MARTES SPORT", "ZOOSERWIS", "MALE ZOO", "FIRANEXSTYL", "AGAT PYSKOWICE", "TERG", "MEDIAEXPERT"], source: "default", createdAt: "", updatedAt: "" },
  { id: "p11", cat: "RTV / AGD / Elektryka", patterns: ["TERG SPÓŁKA", "MEDIAEXPERT", "ALL AGD"], source: "default", createdAt: "", updatedAt: "" },
  { id: "p12", cat: "Opłaty / Prawo", patterns: ["KOMORNIK SĄDOWY", "OPŁATA MIES. KARTA", "PROWIZJA", "OBC.PODATEK", "NALICZONE ODSETKI"], source: "default", createdAt: "", updatedAt: "" },
  { id: "p13", cat: "Gotówka", patterns: ["WYPŁATA GOTÓWKI", "BANKOMAT", "PLANET CASH", "SGB PILSUDSKIEGO", "ING ZWYCIESTWA", "BIPROHUT", "UL ZWIRKI", "UL WYSZYNSKIEGO", "UL POZNANSKA", "UL DWORCOWA"], source: "default", createdAt: "", updatedAt: "" },
  { id: "p14", cat: "Transfer bankowy", patterns: ["ING BANK SLASKI", "ING BANK ŚLĄSKI", "CITY MARCIN", "ALIOR", "MILENIUM", "MILLENNIUM", "PKOBP", "PEKAO", "UNICREDIT", "VELO"], source: "default", createdAt: "", updatedAt: "" },
  { id: "p15", cat: "Transfer własny", patterns: ["KOWALEWSKI MARCIN", "MARCIN KOWALEWSKI", "PRZELEW WŁASNY", "WLASNY", "MARCIN ALIOR BANK", "MARCINCREDIT"], source: "default", createdAt: "", updatedAt: "" },
  { id: "p16", cat: "Spłata karty", patterns: ["SPŁATA KARTY", "CITY MARCIN", "CITIBANK"], source: "default", createdAt: "", updatedAt: "" },
  { id: "p17", cat: "Media / Abonament", patterns: ["TAURON", "PGNIG", "VECTRA", "ORANGE", "PLAY", "T-MOBILE", "PLUS", "NETFLIX", "SPOTIFY", "YOUTUBE", "GOOGLE", "APPLE"], source: "default", createdAt: "", updatedAt: "" },
  { id: "p18", cat: "Czynsz / Gmina", patterns: ["GMINA PYSKOWICE", "CZYNSZ"], source: "default", createdAt: "", updatedAt: "" },
];

// ==================== RULES (107 reguł z nowe rules uzupelnij.js) ====================
export const DEFAULT_RULES = [
  // 1. BANKOWOŚĆ / FINANSE / PŁATNOŚCI
  { match: /KRUK\s*S\.?A\.?/i, category: 1, label: "KRUK S.A. – windykacja/finanse" },
  { match: /Santander\s*Bank\s*Polska/i, category: 1, label: "Santander Bank Polska" },
  { match: /Revolut/i, category: 1, label: "Revolut – fintech" },
  { match: /CREDIT\s*AGRICOLE/i, category: 1, label: "Credit Agricole – bank" },
  { match: /Paypo/i, category: 1, label: "Paypo – płatności odroczone" },
  { match: /IdoPay/i, category: 1, label: "IdoPay – płatności" },
  { match: /Autopay/i, category: 1, label: "Autopay – płatności" },
  { match: /AUTOPAY\s*SPÓŁKA\s*AKCYJNA/i, category: 1, label: "Autopay – płatności" },
  { match: /ul\.\s*Żubra\s*1/i, category: 1, label: "Bank Pekao – oddział" },
  { match: /Jana\s*Pawła\s*II\s*20/i, category: 1, label: "BNP Paribas – oddział" },
  { match: /PROKURA\s*NIESTANDARYZOWANY\s*FUNDUSZ/i, category: 1, label: "Fundusz wierzytelności" },
  { match: /eService/i, category: 1, label: "eService – płatności" },
  { match: /Marcin\s*MBank/i, category: 1, label: "mBank – przelew bankowy" },
  { match: /P4\s*Sp\.?\s*z\s*o\.?o\.?/i, category: 1, label: "P4 – operator telekomunikacyjny (Play)" },
  { match: /pl\.\s*Piłsudskiego\s*1\s*Pyskowice/i, category: 1, label: "Bankomat Planet Cash" },
  { match: /Zwycięstwa\s*65\s*Gliwice/i, category: 1, label: "Bankomat Planet Cash" },
  { match: /Al\.\s*Najświętszej\s*Marii\s*Panny\s*36\/38/i, category: 1, label: "Bankomat" },
  { match: /Przyszowska\s*40\s*Gliwice/i, category: 1, label: "Bankomat" },
  { match: /Żwirki\s*i\s*Wigury\s*60\s*Gliwice/i, category: 1, label: "Bankomat" },
  { match: /Nowy\s*Świat\s*9\s*Gliwice/i, category: 1, label: "Bankomat" },

  // 2. SPOŻYWCZA / GASTRONOMIA
  { match: /KAUFLAND\s*6663/i, category: 2, label: "Kaufland – supermarket" },
  { match: /KAUFLAND\s*PL\s*6663/i, category: 2, label: "Kaufland – supermarket" },
  { match: /LIDL\s*2205/i, category: 2, label: "Lidl – dyskont" },
  { match: /LIDL\s*WIELOWIEJSKA/i, category: 2, label: "Lidl – dyskont" },
  { match: /PIZZERIA\s*VERDE/i, category: 2, label: "Pizzeria Verde" },
  { match: /Kebab\s*u\s*Pajdy/i, category: 2, label: "Kebab u Pajdy" },
  { match: /SM\s*Mlekovita/i, category: 2, label: "Mlekovita – mleczarnia" },
  { match: /PIEKARNIA\s*CIASTKARN/i, category: 2, label: "Piekarnia/Ciastkarnia" },
  { match: /MALA\s*GASTRONOMIA/i, category: 2, label: "Mała Gastronomia" },
  { match: /ZUMMA/i, category: 2, label: "ZUMMA – gastronomia" },
  { match: /Be\s*Happy\s*05/i, category: 2, label: "Be Happy – spożywczy" },
  { match: /SABA\s*1\s*MAJA/i, category: 2, label: "SABA – piekarnia" },
  { match: /Firma\s*KATARZYNKA/i, category: 2, label: "Katarzynka – piekarnia" },
  { match: /SO\s*FLY/i, category: 2, label: "SO FLY – spożywczy" },
  { match: /ZIMNY\s*DRAN/i, category: 2, label: "Zimny Dran – lodziarnia/gastronomia" },
  { match: /GAWO\s*ANDRZEJ\s*GAIDA/i, category: 2, label: "GAWO – gastronomia" },
  { match: /PPHU\s*MARKAM/i, category: 2, label: "MARKAM – sklep mięsny" },
  { match: /PHU\s*Robalski/i, category: 2, label: "PHU Robalski – sklep spożywczo-monopolowy" },
  { match: /134\s*Gliwice/i, category: 2, label: "Gastronomia" },

  // 3. ODZIEŻ / TEKSTYLIA / BEAUTY
  { match: /Zwycięstwa\s*52\s*Gliwice/i, category: 3, label: "Sira – hurt odzieży/tekstyliów" },
  { match: /Infinite\s*Styles\s*Services/i, category: 3, label: "Infinite Styles – odzież/e-commerce (SHEIN)" },
  { match: /Kościuszki\s*1\s*Bytom/i, category: 3, label: "Sklep 4F – odzież" },
  { match: /POLWELL/i, category: 3, label: "POLWELL – hurt kosmetyków/fryzjerstwo" },
  { match: /LPP\s*CROPP/i, category: 3, label: "LPP/Cropp – odzież" },
  { match: /CCC\s*PYSKOWICE/i, category: 3, label: "CCC – obuwie" },
  { match: /HALF\s*PRICE/i, category: 3, label: "Half Price – odzież" },
  { match: /4\s*EVER\s*MAKE\s*UP/i, category: 3, label: "4 Ever Make Up – beauty" },
  { match: /JESSBEAUTY/i, category: 3, label: "JessBeauty – beauty" },
  { match: /STUDIO\s*WERA/i, category: 3, label: "Studio Wera & Mil – beauty" },
  { match: /FASHION\s*OUTLET/i, category: 3, label: "Fashion Outlet – odzież" },
  { match: /SKLEP\s*ODZIEZOWY\s*ANNA/i, category: 3, label: "Sklep odzieżowy Anna" },
  { match: /KWIATY\s*i\s*DEKORARCJE/i, category: 3, label: "Kwiaciarnia/dekoracje" },
  { match: /J\.\s*CHOLOD\s*KWIACIARNIA/i, category: 3, label: "Kwiaciarnia" },
  { match: /3325\s*PYSKOWICE\s*POZNANSKA/i, category: 3, label: "Park handlowy – Kik/Tedi/Sinsay/CCC" },
  { match: /KATARZYNA\s*GNYP/i, category: 3, label: "Katarzyna Gnyp – odzież (JDG)" },

  // 4. ZWIERZĘTA
  { match: /Sklep\s*Zoologiczny/i, category: 4, label: "Sklep zoologiczny" },
  { match: /KAKADU\s*EUROPA\s*CENTR/i, category: 4, label: "Kakadu – sklep zoologiczny" },

  // 5. UŻYWKI
  { match: /Tabasco\s*Vape/i, category: 5, label: "Tabasco Vape – e-papierosy" },
  { match: /FUH\s*KAMIL/i, category: 5, label: "FUH Kamil – e-papierosy" },
  { match: /BUSZEK\s*GROUP/i, category: 5, label: "Buszek Group – e-papierosy" },
  { match: /SIMBA\s*Zabrze/i, category: 5, label: "Simba Zabrze – e-papierosy" },
  { match: /BEST-POL/i, category: 5, label: "Best-Pol – e-papierosy/trafika" },

  // 6. INSTYCUCJE / TRANSPORT
  { match: /DRUGI\s*URZĄD\s*SKARBOWY/i, category: 6, label: "Drugi Urząd Skarbowy – instytucja" },
  { match: /KOLEJE\s*ŚLĄSKIE/i, category: 6, label: "Koleje Śląskie – transport" },
  { match: /BILETOMAT\s*ZTM/i, category: 6, label: "Biletomat ZTM" },
  { match: /BILET\s*ID:001001177/i, category: 6, label: "Bilet komunikacji miejskiej" },
  { match: /ZTM\s*KATOWICE/i, category: 6, label: "ZTM Katowice – transport" },
  { match: /AVISTA/i, category: 6, label: "Avista – systemy biletowe/transport" },
  { match: /Toaleta\s*Gliwice/i, category: 6, label: "Toaleta publiczna" },
  { match: /A375\s*Pyskowice/i, category: 6, label: "Przystanek/transport" },
  { match: /113\s*CK\s*Gliwice/i, category: 6, label: "Bilety PKP" },

  // 7. POZOSTAŁE
  { match: /MARCIN\s*PIOTR\s*KOWALEWSKI/i, category: 7, label: "Osoba prywatna – Marcin Kowalewski" },
  { match: /MARCIN\s*P\s*KOWALEWSKI/i, category: 7, label: "Osoba prywatna – Marcin Kowalewski" },
  { match: /KATARZYNA\s*H\s*SZCZERBA/i, category: 7, label: "Osoba prywatna – Katarzyna Szczerba" },
  { match: /Sławomir\s*Grabowski/i, category: 7, label: "Osoba prywatna – Torebki Na Czasie (JDG)" },
  { match: /Monika\s*Slupsk/i, category: 7, label: "Osoba prywatna – toalety publiczne" },
  { match: /Joanna/i, category: 7, label: "Joanna Kowalewska – przelew na telefon" },
  { match: /JUSTYNA\s*WYPART/i, category: 7, label: "Justyna Wypart – kiosk Ruchu/gazety" },
  { match: /Drzymały\s*6\/2\/6/i, category: 7, label: "Wpłata własna – Marcin Kowalewski" },
  { match: /RAINBOW\s*TOURS/i, category: 7, label: "Rainbow Tours – biuro podróży" },
  { match: /BUDMAR/i, category: 7, label: "Budmar – handel budowlano-spożywczy" },
  { match: /Leroy\s*Merlin/i, category: 7, label: "Leroy Merlin – market budowlany" },
  { match: /FHU\s*AGAPI/i, category: 7, label: "AGAPI – usługi budowlane + handel" },
  { match: /KIP\s*plac\s*Andersa/i, category: 7, label: "KIP – punkt w Andersia (nieokreślone)" },
  { match: /KANC\.?\s*UBEZP\.?\s*WISNIEWSCY/i, category: 7, label: "Wiśniewscy – agencja ubezpieczeniowa" },
  { match: /TELSIM/i, category: 7, label: "Telsim – sprzęt telekomunikacyjny" },
  { match: /SKLEP\s*Z\s*ART\s*GOSPODARCZ/i, category: 7, label: "Sklep artykułów gospodarczych" },
  { match: /CONTACT-TEL/i, category: 7, label: "Contact-Tel – serwis telefonów" },
  { match: /ME\s*M12/i, category: 7, label: "Media Expert (ME M12)" },
  { match: /JANAR/i, category: 7, label: "Janar – sklep instalacyjno-metalowy" },
  { match: /FIRMA\s*HANDLOWA\s*BOGN/i, category: 7, label: "Firma handlowa Bogn" },
  { match: /INTER-COMPLEX/i, category: 7, label: "Inter-Complex – hurt opakowań" },
  { match: /CLINE\s*BOT/i, category: 7, label: "Cline Bot – usługi cyfrowe" },
  { match: /FIRMA\s*HANDLOWA\s*ZBIG/i, category: 7, label: "Firma handlowa Zbig" },
  { match: /Drama\s*Sp\.?\s*z\s*o\.?o\.?/i, category: 7, label: "Drama – księgarnia" },
  { match: /MW_SKLEP\s*NR\s*184/i, category: 7, label: "MW Sklep nr 184" },
  { match: /RTV\s*EURO\s*AGD/i, category: 7, label: "RTV Euro AGD – elektronika" },
  { match: /Sklep\s*BIGA/i, category: 7, label: "Sklep Biga" },
  { match: /AGAT\s*Pyskowice/i, category: 7, label: "Agat – chemia gospodarcza" },
  { match: /1-Minute/i, category: 7, label: "1-Minute – nieokreślone" },
  { match: /CH\s*Platan/i, category: 7, label: "CH Platan – centrum handlowe" },
  { match: /AUTOMATSPEC/i, category: 7, label: "AutomatSpec – automaty samoobsługowe" },
  { match: /MALOWANIE\s*PROSZKOWE/i, category: 7, label: "Malowanie proszkowe – usługi lakiernicze" },
  { match: /BLUEMEDIA/i, category: 7, label: "Bluemedia – subskrypcja gazety" },
  { match: /AUTOMATY\s*RAFAGO/i, category: 7, label: "Automaty Rafago" },
];

// ==================== SŁOWNIK KONTRAHENTÓW (z kontrahenci_eksport.json) ====================
// Wczytywane dynamicznie z pliku JSON, a nie na sztywno w kodzie.
// Poniżej struktura – rzeczywiste dane wczytywane są z pliku kontrahenci_eksport.json
export interface RawContractorExport {
  name: string;
  count: number;
  sum: number;
  categories: string[];
}

export function parseContractorExport(jsonArray: any[]): ContractorEntry[] {
  return jsonArray.map((item) => ({
    name: item.name,
    rawVariants: [item.name],
    category: (item.categories?.[0] || "Pozostałe") as any,
    count: item.count || 0,
    sum: item.sum || 0,
    directions: { in: item.sum > 0 ? 1 : 0, out: item.sum < 0 ? 1 : 0 },
  }));
}

// Eksportuje domyślny słownik do użytku w aplikacji (przed wczytaniem z Firebase)
export const DEFAULT_CONTRACTORS: ContractorEntry[] = [];