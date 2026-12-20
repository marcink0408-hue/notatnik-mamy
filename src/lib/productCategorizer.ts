// Notatnik Mamy – centralny moduł kategoryzacji produktów (productCategorizer.ts).
export type ProductCategory =
  | "Mięso" | "Nabiał" | "Produkty spożywcze" | "Owoce i warzywa" | "Napoje"
  | "Chemia" | "Higiena" | "Piekarnia" | "Słodycze i przekąski" | "Paliwo"
  | "Motoryzacja" | "Leki i zdrowie" | "Odzież" | "Elektronika" | "Dom i ogród"
  | "Zwierzęta" | "Inne";

export const CATEGORY_LABELS: Record<ProductCategory, string> = {
  "Mięso": "Mięso", "Nabiał": "Nabiał", "Produkty spożywcze": "Produkty spożywcze",
  "Owoce i warzywa": "Owoce i warzywa", "Napoje": "Napoje", "Chemia": "Chemia",
  "Higiena": "Higiena", "Piekarnia": "Piekarnia", "Słodycze i przekąski": "Słodycze i przekąski",
  "Paliwo": "Paliwo", "Motoryzacja": "Motoryzacja", "Leki i zdrowie": "Leki i zdrowie",
  "Odzież": "Odzież", "Elektronika": "Elektronika", "Dom i ogród": "Dom i ogród",
  "Zwierzęta": "Zwierzęta", "Inne": "Inne",
};

export interface CategorizationResult {
  nazwa: string;
  kategoria: ProductCategory;
  pewność: "wysoka" | "średnia" | "niska";
  needsReview: boolean;
  matchedKeywords: string[];
}

export interface ReceiptCategorizationSummary {
  items: CategorizationResult[];
  kategorieParagonu: Array<{ kategoria: ProductCategory; liczba: number; pewność: "wysoka" | "średnia" | "niska" }>;
  kategoriaGłówna: ProductCategory | null;
  wszystkiePewne: boolean;
}

function normalizeText(s: string): string {
  return s
    .toLowerCase()
    .replace(/[ąćęłńóśźż]/g, (c) => ({ ą: "a", ć: "c", ę: "e", ł: "l", ń: "n", ó: "o", ś: "s", ź: "z", ż: "z" }[c] || c))
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const SYNONYMS: Record<string, string[]> = {
  "mięso": ["mięsne", "mięsny"], "ser": ["sery", "serkiem", "serze", "serów"],
  "mleko": ["mleka", "mleku", "mleczny"], "chleb": ["chleba", "chleby", "pieczywo", "pieczywa"],
  "woda": ["wodę", "wody", "wodami"], "kawa": ["kawę", "kawy", "kawą"],
  "herbata": ["herbatę", "herbaty", "herbatą"], "jajka": ["jajko", "jaj", "jajecznka"],
  "masło": ["masła", "masłem"], "jogurt": ["jogurtu", "jogurty"],
  "proszek": ["proszku", "proszki"], "płyn": ["płynu", "płyny"],
  "szampon": ["szamponu", "szampony"], "papier": ["papieru", "papiery"],
  "karma": ["karmę", "karmy"], "benzyna": ["benzyny"], "olej": ["oleju", "oleje", "olejami"],
};

function expandSynonyms(norm: string): string[] {
  const variants = new Set<string>([norm]);
  for (const [base, syns] of Object.entries(SYNONYMS)) {
    if (norm.includes(base)) {
      for (const syn of syns) variants.add(norm.replace(base, syn));
    }
  }
  return Array.from(variants);
}

export const CATEGORY_KEYWORDS: Record<ProductCategory, string[]> = {
  "Mięso": ["mięso", "wieprzowina", "wieprz", "wołowina", "wołowa", "woł", "kurczak", "kurczaka", "indyk", "indyka", "kura", "kury", "schab", "szynka", "boczek", "kiełbasa", "kiełbas", "podudzie", "filet", "pierś", "udziec", "łopatka", "karkówka", "golonka", "baranina", "jagnięcina", "cielęcina", "drobi", "drób", "kebab", "parówka", "parówki", "salceson", "pasztet", "boczek", "karbonada", "gulasz", "steak", "stek", "antrykot"],
  "Nabiał": ["ser", "serów", "mleko", "mleka", "jogurt", "jogurtu", "masło", "masła", "śmietana", "śmietany", "kefir", "kefiru", "twaróg", "twarogu", "biały ser", "ser żółty", "ser biały", "ser pleśniowy", "ser topiony", "jajko", "jajka", "jaj", "żółtko", "białko", "kremówka", "serki", "serka", "serkiem", "serze", "serów", "mleczny", "mleczna", "mleczne", "nabiał", "nabiału"],
  "Owoce i warzywa": ["jabłko", "jabłka", "banan", "banany", "pomidor", "pomidory", "ogórek", "ogórki", "marchew", "marchewki", "ziemniak", "ziemniaki", "cebula", "cebuli", "czosnek", "pomarańcza", "pomarańcze", "cytryna", "cytryny", "truskawka", "truskawki", "winogrona", "arbuz", "melon", "kiwi", "gruszka", "gruszki", "śliwka", "śliwki", "brzoskwinia", "morele", "morela", "ananas", "grejpfrut", "mandarynka", "mandarynki", "jagody", "borówka", "borówki", "malina", "maliny", "jeżyna", "jeżyny", "porzeczka", "kapusta", "sałata", "sałatka", "papryka", "papryki", "bakłażan", "cukinia", "dynia", "burak", "buraki", "seler", "pietruszka", "koper", "szpinak", "rukola", "owoc", "owoce", "warzywo", "warzywa", "warzywny", "owocowy"],
  "Napoje": ["woda", "wodę", "sok", "soku", "soki", "kawa", "kawę", "herbata", "herbatę", "herbaty", "kawę", "kawy", "napój", "napoje", "napoj", "cola", "pepsi", "fanta", "sprite", "energetyk", "energetyka", "piwo", "piwa", "wino", "wina", "wódka", "wódki", "whisky", "rum", "rom", "likier", "koniak", "szampan", "prosecco", "aperol", "drink", "kompot", "ziołowa", "owocowy", "sok owocowy", "sok warzywny", "nektar", "gazowana", "mineralna"],
  "Chemia": ["proszek", "proszku", "płyn do naczyń", "płyn", "płynu", "płyny", "czyszczący", "czyszcząca", "chlor", "odkamieniacz", "odplamiacz", "środek czystości", "detergent", "detergenty", "zmywarka", "tabletki do zmywarki", "kapsułki", "płyn do płukania", "mydło", "mydło w płynie", "mydełko", "środek do mycia", "płyn do mycia naczyń"],
  "Higiena": ["papier toaletowy", "papier", "toaletowy", "szampon", "szamponu", "szampony", "pasta do zębów", "pastę do zębów", "pasty do zębów", "szczoteczka", "szczoteczki", "szczotka do zębów", "dezodorant", "dezodorantu", "dezodoranty", "krem", "kremu", "kremy", "balsam", "balsamu", "balsamy", "podpaska", "podpaski", "tampon", "tampony", "wacik", "waciki", "chusteczka", "chusteczki", "higiena", "higieniczny", "higieniczna", "szczotka", "myjka", "gąbka", "gąbki", "myjka do ciała", "żel pod prysznic", "żel do mycia ciała"],
  "Piekarnia": ["chleb", "chleba", "chleby", "bułka", "bułki", "bułkę", "bułka tarta", "tarta", "rogal", "rogale", "rogaliki", "bagietka", "bagietki", "piekarn", "piekarnictwo", "piekarnia", "pieczywo", "pieczywa", "ciabatta", "focaccia", "płatki", "płatki śniadaniowe", "mąka", "mąki", "makaron", "makaronu", "makarony", "ryż", "ryżu", "kasza", "kasze"],
  "Słodycze i przekąski": ["czekolada", "czekolady", "czekoladę", "cukierek", "cukierki", "cukierka", "lizak", "lizaki", "żelki", "żelka", "baton", "batony", "batonik", "batoników", "ciacho", "ciasto", "ciasta", "tort", "torty", "cukier", "cukru", "cukierki", "ciasteczka", "ciasteczko", "ciasteczek", "wafer", "wafel", "wafelki", "piernik", "pierniki", "makowiec", "sernik", "lody", "lodziarn", "kremówka", "chipsy", "chrupki", "krakersy", "krakers", "paluszki", "orzechy", "orzech", "pistacje", "migdały", "suszone owoce", "rodzynki", "żurawina", "żurawinę"],
  "Paliwo": ["benzyna", "benzyny", "olej napędowy", "napędowy", "diesel", "diesla", "diesle", "paliwo", "paliwa", "paliw", "lpG", "lpg", "pb95", "pb98", "on", "etanol", "adblue"],
  "Motoryzacja": ["olej silnikowy", "olej silnika", "oleju silnikowego", "oleju", "oleje", "filtr", "filtry", "filtr oleju", "filtr powietrza", "filtr paliwa", "klocki hamulcowe", "tarcze hamulcowe", "opony", "opona", "ogumowanie", "akumulator", "akumulatory", "świece", "świeca zapłonowa", "płyn chłodniczy", "płyn do spryskiwaczy", "płyn hamulcowy", "smar", "smary", "karoseria", "lakier", "polish", "wosk", "myjnia", "mycie samochodu", "samochód", "auto", "auta", "pojazd", "warsztat", "warsztatu", "serwis", "serwisu", "przegląd", "diagnostyka", "żarówka", "żarówki"],
  "Leki i zdrowie": ["lek", "leki", "tabletki", "tabletka", "tabletek", "suplement", "suplementy", "witamina", "witaminy", "witaminę", "aptek", "apteka", "apteki", "farmacja", "lekarstwo", "lekarstwa", "medykament", "medykamenty", "preparat", "preparaty", "maść", "maści", "krem", "kremu", "plaster", "plastra", "bandaż", "bandaże", "opatrunk", "termometr", "termometry", "ciśnieniomierz", "wapń", "magnez", "żelazo", "cynk"],
  "Odzież": ["ubranie", "ubrania", "ubraniu", "odzież", "odzieży", "bluza", "bluzy", "bluzę", "kurtka", "kurtki", "kurtkę", "płaszcz", "płaszcza", "spodnie", "spodni", "spodniu", "spódnica", "spódnicy", "sukienka", "sukienki", "sukienkę", "koszula", "koszule", "koszulę", "koszulka", "koszulki", "koszulkę", "sweter", "swetry", "swetru", "jeansy", "jeansów", "bielizna", "bielizny", "skarpetki", "skarpety", "rajstopy", "rajstop", "buty", "obuwie", "trampki", "adidasy", "sandały", "sandał", "kapcie", "kapci"],
  "Elektronika": ["telefon", "telefonu", "telefony", "smartfon", "smartfonu", "smartfony", "telefon komórkowy", "laptop", "laptopa", "laptopy", "komputer", "komputera", "komputery", "monitor", "monitory", "tablet", "tabletu", "tablety", "słuchawki", "słuchawek", "słuchawka", "głośnik", "głośniki", "głośnika", "klawiatura", "klawiatury", "mysz", "myszki", "myszka", "drukarka", "drukarki", "drukarkę", "telewizor", "telewizora", "telewizory", "tv", "rtv", "elektronik", "elektroniczny", "elektroniczne", "sprzęt rtv", "sprzęt agd", "agd", "lodówka", "lodówki", "lodówkę", "zmywarka", "zmywarki", "pralka", "pralki", "piekarnik", "piekarniki", "kuchenka", "kuchenki", "odkurzacz", "odkurzacze", "żelazko", "żelazka"],
  "Dom i ogród": ["doniczka", "doniczki", "kwiatek", "kwiaczek", "kwiaty", "kwiatów", "ziemia", "ziemi", "nawóz", "nawozy", "nawozu", "narzędzia", "narzędzie", "narzędzi", "łopata", "łopaty", "grabie", "grabie", "kosiarka", "kosiarki", "wąż ogrodowy", "wąż", "węże", "naczynia", "naczynie", "talerz", "talerze", "kubek", "kubki", "szklanka", "szklanki", "sztućce", "sztućca", "garnek", "garnki", "patelnia", "patelnie", "pojemnik", "pojemniki", "ścierka", "ścierki", "gąbka", "gąbki", "worek", "worki", "worek na śmieci", "worki na śmieci", "worki", "śmieci", "koszyk", "koszyki"],
  "Zwierzęta": ["karma", "karmę", "karmy", "dla psa", "psa", "psu", "psów", "dla kota", "kota", "kocie", "koty", "karmę dla psa", "karmę dla kota", "karma dla psa", "karma dla kota", "kuzeta", "kuzety", "kuweta", "kuwety", "żwirek", "żwirku", "smaczki", "smaczek", "zabawka", "zabawki", "obroża", "obroże", "smycz", "smycze", "klatka", "klatki", "akwarium", "akwaria", "terrarium", "terraria", "ptak", "ptaki", "ptasie", "wodnik", "wodniki", "chomik", "chomiki", "świnka morska", "świnki morskie"],
  "Inne": [],
};

const EXCLUDE_KEYWORDS: Record<ProductCategory, string[]> = {
  "Mięso": ["wegański", "wegetariański", "roślinny"],
  "Nabiał": ["roślinny", "wegański", "bezlaktozowy", "bez laktozy"],
  "Produkty spożywcze": ["usługa", "usługi", "opłata", "karta"],
  "Napoje": [],
  "Chemia": ["spożywczy", "spożywcza", "jadalny"],
  "Higiena": ["spożywczy", "jadalny"],
  "Piekarnia": ["usługa", "opłata"],
  "Słodycze i przekąski": ["usługa", "opłata"],
  "Paliwo": ["olej silnikowy", "olej do silnika"],
  "Motoryzacja": ["spożywczy", "jedzenie"],
  "Leki i zdrowie": ["suplement diety", "spożywczy"],
  "Odzież": ["spożywczy", "jedzenie"],
  "Elektronika": ["spożywczy", "jedzenie"],
  "Dom i ogród": ["spożywczy", "jedzenie"],
  "Zwierzęta": ["dla ludzi", "dla człowieka"],
  "Inne": [],
};

export function categorizeProduct(nazwa: string): CategorizationResult {
  if (!nazwa || nazwa.trim().length < 2) {
    return { nazwa: nazwa.trim(), kategoria: "Inne", pewność: "niska", needsReview: true, matchedKeywords: [] };
  }
  const norm = normalizeText(nazwa);
  if (!norm) {
    return { nazwa: nazwa.trim(), kategoria: "Inne", pewność: "niska", needsReview: true, matchedKeywords: [] };
  }
  const variants = expandSynonyms(norm);
  let bestCat: ProductCategory = "Inne";
  let bestScore = 0;
  let bestMatched: string[] = [];
  let bestPewność: "wysoka" | "średnia" | "niska" = "niska";
  for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    const cat = category as ProductCategory;
    const exclude = EXCLUDE_KEYWORDS[cat] || [];
    if (exclude.some((ex) => norm.includes(ex.toLowerCase()))) continue;
    let score = 0;
    const matched: string[] = [];
    for (const kw of keywords) {
      const kwNorm = normalizeText(kw);
      if (!kwNorm) continue;
      for (const variant of variants) {
        if (variant.includes(kwNorm)) {
          score += kwNorm.length;
          matched.push(kw);
          break;
        }
      }
    }
    const normalizedScore = score / Math.max(norm.length, 1);
    if (normalizedScore > bestScore) {
      bestScore = normalizedScore;
      bestCat = cat;
      bestMatched = matched;
      bestPewność = normalizedScore > 0.5 ? "wysoka" : normalizedScore > 0.2 ? "średnia" : "niska";
    }
  }
  const needsReview = bestPewność === "niska" || bestCat === "Inne";
  return { nazwa: nazwa.trim(), kategoria: bestCat, pewność: bestPewność, needsReview, matchedKeywords: bestMatched };
}

export function categorizeReceiptItems(nazwy: string[]): ReceiptCategorizationSummary {
  const items = nazwy.map((n) => categorizeProduct(n));
  const catMap = new Map<ProductCategory, { liczba: number; pewność: "wysoka" | "średnia" | "niska" }>();
  for (const it of items) {
    const existing = catMap.get(it.kategoria) || { liczba: 0, pewność: it.pewność };
    existing.liczba += 1;
    if (it.pewność === "niska") existing.pewność = "niska";
    else if (it.pewność === "średnia" && existing.pewność === "wysoka") existing.pewność = "średnia";
    catMap.set(it.kategoria, existing);
  }
  const kategorieParagonu = Array.from(catMap.entries())
    .map(([kategoria, v]) => ({ kategoria, liczba: v.liczba, pewność: v.pewność }))
    .sort((a, b) => b.liczba - a.liczba);
  const kategoriaGłówna = kategorieParagonu.length > 0 ? kategorieParagonu[0].kategoria : null;
  const wszystkiePewne = items.every((it) => it.pewność !== "niska" && it.kategoria !== "Inne");
  return { items, kategorieParagonu, kategoriaGłówna, wszystkiePewne };
}

export function categorizeByStore(sprzedawca: string, knownStoreCategories: Record<string, ProductCategory>): ProductCategory | null {
  if (!sprzedawca) return null;
  const norm = normalizeText(sprzedawca);
  for (const [sklep, cat] of Object.entries(knownStoreCategories)) {
    if (normalizeText(sklep) === norm) return cat;
  }
  return null;
}