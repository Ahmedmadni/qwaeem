import assert from "node:assert/strict";
import { test } from "node:test";
import {
  DEFAULT_ACCOUNTS,
  DEFAULT_COMPANY,
  balanceSheet,
  incomeStatement,
  parseAmount,
  trialBalanceTotals,
  zakatDeclaration,
} from "../src/lib/accounting.ts";
import { createProjectSnapshot, parseProjectSnapshot } from "../src/lib/project.ts";

test("example trial balance reconciles through income and financial position", () => {
  const tb = trialBalanceTotals(DEFAULT_ACCOUNTS);
  const income = incomeStatement(DEFAULT_ACCOUNTS);
  const position = balanceSheet(DEFAULT_ACCOUNTS);
  assert.equal(tb.totalDebit, 1_484_000);
  assert.equal(tb.totalCredit, 1_484_000);
  assert.equal(income.totalZakat, 18_000);
  assert.equal(income.netIncome, 6_000);
  assert.equal(position.totalAssets, 826_000);
  assert.equal(position.totalLiabilities, 418_000);
  assert.equal(position.totalEquity, 408_000);
  assert.equal(position.variance, 0);
});

test("unreviewed worksheet cannot return a statutory zakat liability", () => {
  const result = zakatDeclaration(DEFAULT_ACCOUNTS);
  assert.equal(result.zakatDue, null);
});

test("invalid money is rejected rather than silently changed to zero", () => {
  assert.equal(parseAmount("١٢٣٫٤٥".replace("٫", ".")), 123.45);
  assert.throws(() => parseAmount("1x"), /مبلغ غير صالح/);
  assert.throws(() => parseAmount("12.345"), /مبلغ غير صالح/);
});

test("a saved project restores its fiscal dates and balances", () => {
  const file = JSON.stringify(createProjectSnapshot(DEFAULT_COMPANY, DEFAULT_ACCOUNTS));
  const restored = parseProjectSnapshot(file);
  assert.equal(restored.company.periodStart, "2025-01-01");
  assert.equal(restored.company.periodEnd, "2025-12-31");
  assert.equal(balanceSheet(restored.accounts).variance, 0);
});

test("project import rejects duplicate ids, unknown types and invalid dates", () => {
  const snapshot = createProjectSnapshot(DEFAULT_COMPANY, DEFAULT_ACCOUNTS);
  snapshot.accounts[1]!.id = snapshot.accounts[0]!.id;
  assert.throws(() => parseProjectSnapshot(JSON.stringify(snapshot)), /معرّف مكرر/);
  snapshot.accounts[1]!.id = "different";
  snapshot.accounts[1]!.type = "not-a-type" as (typeof snapshot.accounts)[1]["type"];
  assert.throws(() => parseProjectSnapshot(JSON.stringify(snapshot)), /تصنيف الحساب/);
  snapshot.accounts[1]!.type = "currentAsset";
  snapshot.company.periodEnd = "2025-02-30";
  assert.throws(() => parseProjectSnapshot(JSON.stringify(snapshot)), /تاريخا بداية/);
});
