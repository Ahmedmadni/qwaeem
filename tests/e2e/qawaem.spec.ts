import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { strFromU8, unzipSync } from "fflate";
import * as XLSX from "xlsx";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await expect(page).toHaveTitle(/قوائم/);
});

test("واجهة عربية ومطابقة الإقرار تعرض الحقول وحالات الجاهزية", async ({ page }) => {
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(
    page.getByRole("heading", { name: /القوائم المالية والإقرار الزكوي/ }),
  ).toBeVisible();
  const zakatTab = page.getByRole("button", { name: "ورقة الزكاة حساب واعتماد" });
  await zakatTab.click();
  await expect(zakatTab).toHaveAttribute("aria-current", "true");

  const mapping = page.getByTestId("zakat-return-mapping");
  await expect(mapping.getByRole("heading", { name: "مطابقة الإقرار الزكوي" })).toBeVisible();
  await expect(mapping).toContainText("44");
  await expect(mapping).toContainText("بيانات المكلف والفترة");
  await expect(mapping).toContainText("احتساب الزكاة");
  await expect(mapping).toContainText("تسعير المعاملات والأطراف ذات العلاقة");
  await expect(mapping).toContainText("هذه مطابقة دلالية قابلة للتدقيق");
});

test("التخطيط المرجعي يحافظ على غلاف مستقل وقائمة دخل واضحة", async ({ page }) => {
  const exportRoot = page.getByTestId("print-export-root");
  await exportRoot.evaluate((element) => {
    const root = element as HTMLElement;
    root.style.position = "relative";
    root.style.right = "auto";
    root.style.opacity = "1";
    root.style.pointerEvents = "auto";
  });

  const print = page.getByTestId("statements-print");
  const sections = print.locator(":scope > section");
  await expect(sections).toHaveCount(9);
  await expect(print.locator('[data-print-section="company-cover"]')).toContainText(
    "بيانات المنشأة",
  );
  await expect(print.locator('[data-print-section="company-cover"]')).not.toContainText(
    "ميزان المراجعة",
  );
  await expect(print.locator("section.print-page")).toHaveCount(8);
  await expect(
    print.locator('[data-print-section="income-statement"] th').filter({ hasText: "إيضاح" }),
  ).toHaveCount(1);
  await expect(
    print.locator('[data-print-section="financial-position"] th').filter({ hasText: "إيضاح" }),
  ).toHaveCount(1);

  await expect(print.locator('[data-print-section="company-cover"]')).toHaveScreenshot(
    "company-cover.png",
  );
  await expect(print.locator('[data-print-section="income-statement"]')).toHaveScreenshot(
    "income-statement.png",
  );
});

test("تصدير Word ينتج DOCX كاملاً بفواصل صفحات وبنود صفرية", async ({ page }) => {
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "تصدير Word" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^القوائم-المالية-\d{4}\.docx$/);

  const path = await download.path();
  expect(path).not.toBeNull();
  const archive = unzipSync(new Uint8Array(await readFile(path!)));
  const documentXml = strFromU8(archive["word/document.xml"]!);
  expect(documentXml).toContain("بيانات المنشأة");
  expect(documentXml).toContain("ميزان المراجعة");
  expect(documentXml).toContain("الإقرار وورقة العمل الزكوية");
  expect(documentXml).toContain("إيضاح (1)");
  expect(documentXml).toContain("0.00");
  expect(documentXml.match(/w:br w:type="page"/g)?.length).toBe(8);
  expect(documentXml).toContain("<w:tblHeader/>");
  expect(documentXml).toContain("<w:cantSplit/>");
  expect(documentXml).toContain("<w:keepNext/>");
});

test("تصدير Excel يربط بنود القوائم بأرقام الإيضاحات", async ({ page }) => {
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "تصدير Excel" }).click();
  const download = await downloadPromise;
  const path = await download.path();
  expect(path).not.toBeNull();

  const workbook = XLSX.read(await readFile(path!));
  const incomeSheet = workbook.Sheets["قائمة الدخل"];
  const notesSheet = workbook.Sheets["الإيضاحات المتممة"];
  expect(incomeSheet).toBeDefined();
  expect(notesSheet).toBeDefined();

  const incomeRows = XLSX.utils.sheet_to_json<(string | number)[]>(incomeSheet!, {
    header: 1,
    raw: true,
  });
  const header = incomeRows.find((row) => row[0] === "البند");
  const revenue = incomeRows.find((row) => row[0] === "إيرادات بيع البضائع");
  expect(header?.[1]).toBe("إيضاح");
  expect(typeof revenue?.[1]).toBe("number");

  const noteRows = XLSX.utils.sheet_to_json<(string | number)[]>(notesSheet!, {
    header: 1,
    raw: true,
  });
  expect(noteRows.some((row) => String(row[0] ?? "").startsWith("إيضاح (1) —"))).toBe(true);
});

test("تصدير PDF ينتج مستنداً فعلياً متعدد الصفحات", async ({ page }) => {
  await page.getByRole("button", { name: "تصدير PDF" }).click();
  const printFrame = page.locator('iframe[style*="right: -10000px"]');
  await expect(printFrame).toHaveCount(1);
  const frameHandle = await printFrame.elementHandle();
  const frame = await frameHandle?.contentFrame();
  expect(frame).not.toBeNull();
  const html = await frame!.content();
  expect(html).toContain('data-print-section="company-cover"');
  expect(html).toContain('data-print-section="notes"');

  await expect(
    page.getByText("تم تجهيز القوائم للطباعة — اختر «حفظ بصيغة PDF» من نافذة الطباعة"),
  ).toBeVisible();

  await page.setContent(html, { waitUntil: "load" });
  await page.emulateMedia({ media: "print" });
  const pdf = await page.pdf({ format: "A4", printBackground: true, preferCSSPageSize: true });
  const pageCount = pdf.toString("latin1").match(/\/Type\s*\/Page\b/g)?.length ?? 0;
  expect(pdf.byteLength).toBeGreaterThan(100_000);
  expect(pageCount).toBeGreaterThanOrEqual(9);
});
