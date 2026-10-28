import * as XLSX from "xlsx";
import { parseTrialBalanceFile, accountClassificationIssues } from "/dev-server/src/lib/accounting.ts";
import { test, expect } from "vitest";
test("blank cells", async () => {
  const ws = XLSX.utils.aoa_to_sheet([["اسم الحساب","نوع الحساب","التصنيف الضريبي","التصنيف الزكوي","مدين حالي","دائن حالي"],["حساب س","","","",100,0]]);
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "x");
  const buf = XLSX.write(wb,{type:"array",bookType:"xlsx"});
  const [a] = await parseTrialBalanceFile(new File([buf],"a.xlsx"));
  expect(a!.typeMissing).toBe(true); expect(a!.taxMissing).toBe(true); expect(a!.zakatClass).toBe("unclassified");
  expect(accountClassificationIssues(a!)).toContain("نوع الحساب غير محدد");
});
