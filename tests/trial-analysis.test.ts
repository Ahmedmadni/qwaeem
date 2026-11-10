import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_ACCOUNTS, DEFAULT_COMPANY } from "../src/lib/accounting.ts";
import { analysisTotals, applyTrialClassificationProposals, buildTrialAnalysisInput, trialAnalysisInputSchema, validateClassificationProposals, type ClassificationProposal } from "../src/lib/trial-analysis.ts";

test("analysis excludes company identifiers and preserves blank classifications", () => {
  const first = DEFAULT_ACCOUNTS[0];
  assert.ok(first);
  const input = buildTrialAnalysisInput([{ ...first, typeMissing: true, taxMissing: true, zakatClass: "unclassified" }], DEFAULT_COMPANY);
  assert.equal(input.accounts[0]?.type, null);
  assert.equal(input.accounts[0]?.tax, null);
  assert.equal(input.accounts[0]?.zakat, null);
  assert.equal("crNumber" in input, false);
  assert.equal("logo" in input, false);
});
test("analysis calculates actual debit and credit without changing accounts", () => {
  const first = DEFAULT_ACCOUNTS[0]; assert.ok(first);
  const accounts = [{ ...first, debit: "123.00", credit: "23.00" }];
  const before = JSON.stringify(accounts);
  assert.deepEqual(analysisTotals(buildTrialAnalysisInput(accounts, DEFAULT_COMPANY)), { debit: 123, credit: 23, difference: 100, balanced: false });
  assert.equal(JSON.stringify(accounts), before);
});
test("analysis rejects an empty trial balance and nonfinite amounts", () => {
  const input = buildTrialAnalysisInput(DEFAULT_ACCOUNTS.slice(0, 1), DEFAULT_COMPANY);
  assert.equal(trialAnalysisInputSchema.safeParse({ ...input, accounts: [] }).success, false);
  assert.equal(trialAnalysisInputSchema.safeParse({ ...input, accounts: [{ ...input.accounts[0], debit: Infinity }] }).success, false);
});

const accruedProposal = (accountId: string): ClassificationProposal => ({ accountId, statementClass: "accruedRevenue", taxClass: "none", zakatClass: null, reason: "إيراد مستحق غير محصل" });
test("approved AI classification inserts accrued revenues as current assets without changing balances or identity", () => {
  const first = DEFAULT_ACCOUNTS[0]; assert.ok(first);
  const account = { ...first, name: "إيرادات مستحقة", type: "revenue" as const, debit: "1250.00", credit: "0.00", priorDebit: "500.00", typeMissing: true, taxMissing: true, zakatClass: "unclassified" as const };
  const accounts = [account];
  const before = JSON.stringify(accounts);
  const result = applyTrialClassificationProposals(accounts, [accruedProposal(account.id)], JSON.stringify({ accounts, fiscalYear: "2025" }), "2025");
  assert.equal(result[0]?.type, "currentAsset");
  assert.equal(result[0]?.statementClass, "accruedRevenue");
  assert.equal(result[0]?.noteClass, "receivables");
  assert.equal(result[0]?.cashFlowClass, "operating");
  assert.equal(result[0]?.debit, "1250.00");
  assert.equal(result[0]?.priorDebit, "500.00");
  assert.equal(result[0]?.id, account.id);
  assert.equal(result[0]?.name, "إيرادات مستحقة");
  assert.equal(result[0]?.mappingConfidence, "inferred");
  assert.equal(result[0]?.typeMissing, false);
  assert.equal(result[0]?.taxMissing, false);
  assert.equal(JSON.stringify(accounts), before);
});
test("AI insertion rejects stale snapshots", () => {
  const first = DEFAULT_ACCOUNTS[0]; assert.ok(first);
  assert.throws(() => applyTrialClassificationProposals([first], [accruedProposal(first.id)], "outdated", "2025"));
});
test("uncertain AI tax and zakat classifications remain blank for manual review", () => {
  const first = DEFAULT_ACCOUNTS[0]; assert.ok(first);
  const account = { ...first, taxMissing: true, zakatClass: "unclassified" as const };
  const accounts = [account];
  const proposal = { ...accruedProposal(account.id), taxClass: null };
  const result = applyTrialClassificationProposals(accounts, [proposal], JSON.stringify({ accounts, fiscalYear: "2025" }), "2025");
  assert.equal(result[0]?.taxMissing, true);
  assert.equal(result[0]?.zakatClass, "unclassified");
});
test("AI classification rejects unknown IDs and duplicate targets", () => {
  const input = buildTrialAnalysisInput(DEFAULT_ACCOUNTS.slice(0, 1), DEFAULT_COMPANY);
  const id = input.accounts[0]?.id; assert.ok(id);
  assert.throws(() => validateClassificationProposals(input, [accruedProposal("unknown")]));
  assert.throws(() => validateClassificationProposals(input, [accruedProposal(id), accruedProposal(id)]));
});
test("AI classification rejects split accounts and incompatible zakat classifications", () => {
  const input = buildTrialAnalysisInput(DEFAULT_ACCOUNTS.slice(0, 1), DEFAULT_COMPANY);
  const account = input.accounts[0]; assert.ok(account);
  assert.throws(() => validateClassificationProposals({ ...input, accounts: [{ ...account, splitAccount: true }] }, [accruedProposal(account.id)]));
  assert.throws(() => validateClassificationProposals(input, [{ ...accruedProposal(account.id), zakatClass: "capital" }]));
});