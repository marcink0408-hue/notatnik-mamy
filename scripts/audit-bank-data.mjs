/**
 * Notatnik Mamy – Read-Only Bank Data Audit Script
 * READ-ONLY: does not modify Firebase or app code.
 */

const DATABASE_URL = "https://marcin-dom-default-rtdb.europe-west1.firebasedatabase.app";
const BANK_DATA_PATH = "/notatnik_mamy/bank_data/transactions";
const SYNC_METADATA_PATH = "/notatnik_mamy/bank_data/sync_metadata";

async function fetchJson(path) {
  const url = DATABASE_URL + path + ".json";
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error("HTTP " + response.status + " for " + url);
  }
  return response.json();
}

async function main() {
  console.log("==========================================");
  console.log("NOTATNIK MAMY – Bank Data Audit (READ-ONLY)");
  console.log("==========================================\n");

  console.log("Fetching all transactions from Firebase RTDB...");
  const allTransactions = await fetchJson(BANK_DATA_PATH);

  if (!allTransactions || typeof allTransactions !== "object") {
    console.error("No transaction data found at", BANK_DATA_PATH);
    return;
  }

  const bankNames = Object.keys(allTransactions).sort();
  console.log("Found " + bankNames.length + " bank sub-node(s): " + bankNames.join(", ") + "\n");

  const perBank = {};
  let totalFirebaseRecords = 0;
  const allKeys = [];
  const allRecords = [];

  for (const bankName of bankNames) {
    const bankData = allTransactions[bankName];
    if (!bankData || typeof bankData !== "object") continue;
    const txKeys = Object.keys(bankData);
    const recordCount = txKeys.length;
    perBank[bankName] = recordCount;
    totalFirebaseRecords += recordCount;
    for (const txKey of txKeys) {
      allKeys.push({ bank: bankName, key: txKey });
      allRecords.push({ bank: bankName, key: txKey, ...bankData[txKey] });
    }
  }

  console.log("=== RECORD COUNTS PER SUB-NODE ===");
  for (const [bank, count] of Object.entries(perBank)) {
    console.log("  " + bank + ": " + count + " records");
  }
  console.log("  TOTAL Firebase records: " + totalFirebaseRecords);
  console.log("  TOTAL unique keys: " + allKeys.length + "\n");

  const keyMap = new Map();
  let duplicateKeys = 0;
  for (const { bank, key } of allKeys) {
    if (keyMap.has(key)) {
      duplicateKeys++;
      keyMap.get(key).push(bank);
    } else {
      keyMap.set(key, [bank]);
    }
  }
  console.log("=== DUPLICATE KEY ANALYSIS ===");
  console.log("  Duplicate keys: " + duplicateKeys);
  if (duplicateKeys > 0) {
    for (const [key, banks] of keyMap.entries()) {
      if (banks.length > 1) {
        console.log("    Key \"" + key + "\" in banks: " + banks.join(", "));
      }
    }
  }
  console.log("");

  const missingDate = allRecords.filter(r => !r.dateISO && !r.date).length;
  const missingAmount = allRecords.filter(r => r.amount === undefined && r.amount !== 0).length;
  const missingDesc = allRecords.filter(r => !r.title && !r.opis && !r.originalTitle).length;
  const missingContr = allRecords.filter(r => !r.contractor && !r.contractorCanon && !r.contractorRaw && !r.sprzedawca).length;
  const missingSig = allRecords.filter(r => !r.signature && !r.originalTxId).length;
  const zeroAmount = allRecords.filter(r => r.amount === 0).length;
  const negativeAmount = allRecords.filter(r => r.amount && r.amount < 0).length;
  const positiveAmount = allRecords.filter(r => r.amount && r.amount > 0).length;

  console.log("=== FIELD COMPLETENESS ANALYSIS ===");
  console.log("  Missing date: " + missingDate);
  console.log("  Missing amount: " + missingAmount);
  console.log("  Missing description: " + missingDesc);
  console.log("  Missing contractor: " + missingContr);
  console.log("  Missing signature/originalTxId: " + missingSig);
  console.log("  Amount = 0: " + zeroAmount);
  console.log("  Negative amount (expense): " + negativeAmount);
  console.log("  Positive amount (income): " + positiveAmount + "\n");

  console.log("=== SYNC METADATA (reference only) ===");
  try {
    const syncMeta = await fetchJson(SYNC_METADATA_PATH);
    console.log("  transactionCount: " + (syncMeta?.transactionCount ?? "N/A"));
    console.log("  status: " + (syncMeta?.status ?? "N/A"));
    console.log("  lastSync: " + (syncMeta?.lastSync ?? "N/A"));
    console.log("  banks: " + (syncMeta?.banks?.join(", ") ?? "N/A"));
    console.log("  Diff (Firebase - metadata): " + (totalFirebaseRecords - (syncMeta?.transactionCount ?? 0)));
  } catch (e) {
    console.log("  Could not fetch sync_metadata: " + e.message);
  }
  console.log("");

  const mixedData = allTransactions["MIXED"];
  if (mixedData) {
    const mixedKeys = Object.keys(mixedData);
    console.log("=== MIXED SUB-NODE DETAILS ===");
    console.log("  Records in MIXED: " + mixedKeys.length);
    const dates = [];
    for (const key of mixedKeys) {
      const rec = mixedData[key];
      if (rec.dateISO) dates.push(rec.dateISO);
      else if (rec.date) dates.push(rec.date);
    }
    if (dates.length > 0) {
      dates.sort();
      console.log("  Date range: " + dates[0] + " to " + dates[dates.length - 1]);
    }
    const mixedMissingDate = mixedKeys.filter(k => !mixedData[k].dateISO && !mixedData[k].date).length;
    console.log("  Missing date in MIXED: " + mixedMissingDate);
  } else {
    console.log("=== MIXED SUB-NODE ===");
    console.log("  MIXED sub-node NOT FOUND");
  }
  console.log("");

  console.log("=== DISCREPANCY ANALYSIS ===");
  console.log("  Firebase total: " + totalFirebaseRecords);
  console.log("  Notatnik reported: 3583");
  console.log("  Difference: " + (totalFirebaseRecords - 3583));
  console.log("");

  const report = {
    auditTimestamp: new Date().toISOString(),
    firebaseUrl: DATABASE_URL,
    path: BANK_DATA_PATH,
    summary: {
      totalFirebaseRecords,
      totalUniqueKeys: allKeys.length,
      notatnikReported: 3583,
      difference: totalFirebaseRecords - 3583,
      perBank,
      duplicateKeys,
      fieldCompleteness: {
        missingDate,
        missingAmount,
        missingDescription: missingDesc,
        missingContractor: missingContr,
        missingSignature: missingSig,
        zeroAmount,
        negativeAmount,
        positiveAmount,
      },
    },
    records: allRecords.map(r => ({
      firebaseKey: r.key,
      bank: r.bank,
      dateISO: r.dateISO || null,
      date: r.date || null,
      amount: r.amount || null,
      title: r.title || r.opis || r.originalTitle || null,
      contractor: r.contractor || r.contractorCanon || r.contractorRaw || r.sprzedawca || null,
      signature: r.signature || r.originalTxId || null,
      category: r.finalCategory || r.category || null,
    })),
  };

  const fs = await import("fs");
  fs.writeFileSync("c:\\Users\\Marcin\\Desktop\\NOTATNIK\\scripts\\audit-report.json", JSON.stringify(report, null, 2));
  console.log("Detailed report saved to scripts/audit-report.json");
  console.log("\nAudit complete.");
}

main().catch(err => {
  console.error("Audit failed:", err);
  process.exit(1);
});
