import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_ACCOUNTS, DEFAULT_COMPANY } from "../src/lib/accounting.ts";
import { analysisTotals, buildTrialAnalysisInput, trialAnalysisInputSchema } from "../src/lib/trial-analysis.ts";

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