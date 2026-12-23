// Notatnik Mamy – zarządzanie regułami i słownikiem bankowym w Firebase
// Dane przechowywane w kolekcji ocrStoreTemplates pod kluczem "bank_rules" i "bank_contractors"
// Nie nadpisuje zmian użytkownika przy każdym uruchomieniu (merge).

import {
  dbService,
  type EntityKind,
} from "./db";
import type { BankRule, PatternRule, ContractorEntry } from "./bankTypes";

const RULES_PATH = "bank_rules";
const PATTERN_RULES_PATH = "bank_pattern_rules";
const CONTRACTORS_PATH = "bank_contractors";
const PERMANENT_RULES_PATH = "bank_permanent_rules";

// ---------- Reguły użytkownika (BankRule) ----------

export async function getUserBankRules(): Promise<BankRule[]> {
  try {
    const snap = await dbService.getOnce("ocrStoreTemplates", RULES_PATH);
    if (!snap) return [];
    return (snap as any).rules || [];
  } catch {
    return [];
  }
}

export async function saveUserBankRule(rule: BankRule): Promise<void> {
  const existing = await getUserBankRules();
  const idx = existing.findIndex((r) => r.id === rule.id);
  if (idx >= 0) {
    existing[idx] = rule;
  } else {
    existing.push(rule);
  }
  await dbService.set("ocrStoreTemplates", RULES_PATH, { rules: existing, updatedAt: new Date().toISOString() });
}

export async function removeUserBankRule(id: string): Promise<void> {
  const existing = await getUserBankRules();
  const filtered = existing.filter((r) => r.id !== id);
  await dbService.set("ocrStoreTemplates", RULES_PATH, { rules: filtered, updatedAt: new Date().toISOString() });
}

export async function exportUserBankRules(): Promise<string> {
  const rules = await getUserBankRules();
  return JSON.stringify({ rules, exportedAt: new Date().toISOString() }, null, 2);
}

export async function importUserBankRules(json: string): Promise<void> {
  const data = JSON.parse(json);
  const rules: BankRule[] = data.rules || [];
  await dbService.set("ocrStoreTemplates", RULES_PATH, { rules, updatedAt: new Date().toISOString() });
}

// ---------- Reguły wzorcowe (PatternRule) ----------

export async function getUserPatternRules(): Promise<PatternRule[]> {
  try {
    const snap = await dbService.getOnce("ocrStoreTemplates", PATTERN_RULES_PATH);
    if (!snap) return [];
    return (snap as any).rules || [];
  } catch {
    return [];
  }
}

export async function saveUserPatternRule(rule: PatternRule): Promise<void> {
  const existing = await getUserPatternRules();
  const idx = existing.findIndex((r) => r.id === rule.id);
  if (idx >= 0) {
    existing[idx] = rule;
  } else {
    existing.push(rule);
  }
  await dbService.set("ocrStoreTemplates", PATTERN_RULES_PATH, { rules: existing, updatedAt: new Date().toISOString() });
}

export async function removeUserPatternRule(id: string): Promise<void> {
  const existing = await getUserPatternRules();
  const filtered = existing.filter((r) => r.id !== id);
  await dbService.set("ocrStoreTemplates", PATTERN_RULES_PATH, { rules: filtered, updatedAt: new Date().toISOString() });
}

// ---------- Słownik kontrahentów ----------

export async function getBankContractors(): Promise<ContractorEntry[]> {
  try {
    const snap = await dbService.getOnce("ocrStoreTemplates", CONTRACTORS_PATH);
    if (!snap) return [];
    return (snap as any).contractors || [];
  } catch {
    return [];
  }
}

export async function saveBankContractor(contractor: ContractorEntry): Promise<void> {
  const existing = await getBankContractors();
  const idx = existing.findIndex((c) => c.name === contractor.name);
  if (idx >= 0) {
    existing[idx] = contractor;
  } else {
    existing.push(contractor);
  }
  await dbService.set("ocrStoreTemplates", CONTRACTORS_PATH, { contractors: existing, updatedAt: new Date().toISOString() });
}

export async function removeBankContractor(name: string): Promise<void> {
  const existing = await getBankContractors();
  const filtered = existing.filter((c) => c.name !== name);
  await dbService.set("ocrStoreTemplates", CONTRACTORS_PATH, { contractors: filtered, updatedAt: new Date().toISOString() });
}

export async function exportBankContractors(): Promise<string> {
  const contractors = await getBankContractors();
  return JSON.stringify({ contractors, exportedAt: new Date().toISOString() }, null, 2);
}

export async function importBankContractors(json: string): Promise<void> {
  const data = JSON.parse(json);
  const contractors: ContractorEntry[] = data.contractors || [];
  await dbService.set("ocrStoreTemplates", CONTRACTORS_PATH, { contractors, updatedAt: new Date().toISOString() });
}

// ---------- Reguły trwałe (PERMANENT_RULES) ----------

export async function getPermanentBankRules(): Promise<Record<string, string>> {
  try {
    const snap = await dbService.getOnce("ocrStoreTemplates", PERMANENT_RULES_PATH);
    if (!snap) return {};
    return (snap as any).rules || {};
  } catch {
    return {};
  }
}

export async function savePermanentBankRule(key: string, category: string): Promise<void> {
  const existing = await getPermanentBankRules();
  existing[key] = category;
  await dbService.set("ocrStoreTemplates", PERMANENT_RULES_PATH, { rules: existing, updatedAt: new Date().toISOString() });
}

export async function removePermanentBankRule(key: string): Promise<void> {
  const existing = await getPermanentBankRules();
  delete existing[key];
  await dbService.set("ocrStoreTemplates", PERMANENT_RULES_PATH, { rules: existing, updatedAt: new Date().toISOString() });
}

export async function exportPermanentBankRules(): Promise<string> {
  const rules = await getPermanentBankRules();
  return JSON.stringify({ rules, exportedAt: new Date().toISOString() }, null, 2);
}

export async function importPermanentBankRules(json: string): Promise<void> {
  const data = JSON.parse(json);
  const rules: Record<string, string> = data.rules || {};
  await dbService.set("ocrStoreTemplates", PERMANENT_RULES_PATH, { rules, updatedAt: new Date().toISOString() });
}