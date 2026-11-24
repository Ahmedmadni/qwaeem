import * as XLSX from "xlsx";
import { parseTrialBalanceFile, accountClassificationIssues } from "../src/lib/accounting.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
test("blank cells", async () => {
  const ws = XLSX.utils.aoa_to_sheet([["اسم الحساب","نوع الحساب","التصنيف الضريبي","التصنيف الزكوي","مدين حالي","دائن حالي"],["حساب س","","","",100,0]]);
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "x");
  const buf = XLSX.write(wb,{type:"array",bookType:"xlsx"});
  const [a] = await parseTrialBalanceFile(new File([buf],"a.xlsx"));
  assert.equal(a!.typeMissing, true); assert.equal(a!.taxMissing, true); assert.equal(a!.zakatClass, "unclassified");
  assert.ok(accountClassificationIssues(a!).includes("نوع الحساب غير محدد"));
});

test("account name column is not confused with account number column", async () => {
  const XLSX = await import("xlsx");
  const { parseTrialBalanceFile } = await import("../src/lib/accounting.ts");
  const ws = XLSX.utils.aoa_to_sheet([["رقم الحساب","اسم الحساب","نوع الحساب","مدين","دائن"],["1103","إيرادات مستحقة","","1250","0"],["3101","رأس المال","","0","1250"]]);
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "TB");
  const buf = XLSX.write(wb, { type: "array", bookType: "xlsx" });
  const accounts = await parseTrialBalanceFile(new File([buf], "tb.xlsx"));
  assert.deepEqual(accounts.map((a) => a.name), ["إيرادات مستحقة", "رأس المال"]);
});
