import assert from "node:assert/strict";
import { test } from "node:test";
import { applyTypeDefaults, parseTypeDefaults } from "../src/lib/type-classification-defaults.ts";
import type { Account } from "../src/lib/accounting.ts";

const account: Account = { id: "a", name: "إيرادات مستحقة", type: "currentAsset", debit: "1250", credit: "0", priorDebit: "100", taxMissing: true, zakatClass: "unclassified" };
const rules = parseTypeDefaults({ currentAsset: { taxClass: "vatInput", zakatClass: "tradeReceivable" } });
test("type defaults fill tax and zakat without changing balances or identity", () => {
  const [result] = applyTypeDefaults([account], rules);
  assert.ok(result);
  assert.equal(result.taxClass, "vatInput"); assert.equal(result.zakatClass, "tradeReceivable"); assert.equal(result.taxMissing, false);
  assert.equal(result.mappingConfidence, "inferred");
  assert.deepEqual([result.id, result.name, result.debit, result.credit, result.priorDebit], ["a", "إيرادات مستحقة", "1250", "0", "100"]);
  assert.equal(account.taxMissing, true);
});
test("explicit manual or imported classifications are preserved", () => {
  for (const mappingSource of ["manual", "imported"] as const) {
    const explicit: Account = { ...account, taxMissing: false, taxClass: "none", zakatClass: "cash", mappingSource };
    assert.equal(applyTypeDefaults([explicit], rules)[0], explicit);
  }
});
test("missing account type and split accounts are not classified by type defaults", () => {
  const unknown = { ...account, typeMissing: true };
  assert.equal(applyTypeDefaults([unknown], rules)[0], unknown);
  const split: Account = { ...account, allocations: [{ id: "split", label: "حصة", statementClass: "bankBalances", amount: "1250", priorAmount: "100", noteClass: "cashEquivalents", cashFlowClass: "cashEquivalent", taxClass: "none", counterpartyClass: "bank", holdingPurpose: "operatingUse", zakatClass: "cash" }] };
  assert.equal(applyTypeDefaults([split], rules)[0], split);
});
test("invalid catalog values or incompatible zakat types are rejected", () => {
  assert.throws(() => parseTypeDefaults({ currentAsset: { taxClass: "invalid", zakatClass: "cash" } }));
  assert.throws(() => parseTypeDefaults({ revenue: { taxClass: "none", zakatClass: "cash" } }));
});
test("new accounts receive configured defaults instead of generated generic defaults", () => {
  const [result] = applyTypeDefaults([{ ...account, taxMissing: false, taxClass: "none", zakatClass: "cash" }], rules, "new");
  assert.equal(result?.taxClass, "vatInput"); assert.equal(result?.zakatClass, "tradeReceivable");
});
test("empty rules leave all accounts unchanged", () => {
  assert.equal(applyTypeDefaults([account], parseTypeDefaults({}))[0], account);
});