import * as XLSX from "xlsx";
import { canonicalStringify, sha256Hex } from "./audit-fingerprint.ts";
import type { ClientMissingRequirement, CompanyProfile } from "./accounting.ts";

export const FINAL_REVIEW_STATUSES = {
  pending: "مفتوح — لم يبدأ",
  awaitingClient: "بانتظار العميل",
  underReview: "قيد المراجعة",
  documented: "تم توثيق المعالجة",
  closed: "مغلق آلياً بعد زوال الاستثناء",
} as const;

export type FinalReviewStatus = keyof typeof FINAL_REVIEW_STATUSES;

export interface FinalReviewAction {
  requirementId: string;
  requirementDigest: string;
  area: ClientMissingRequirement["area"];
  item: string;
  detail: string;
  requiredAction: string;
  responsibleParty: ClientMissingRequirement["responsibleParty"];
  status: FinalReviewStatus;
  response: string;
  evidence: string;
  owner: string;
  revision: number;
  updatedAt: string;
  closedAt: string;
}

export interface FinalReviewRegisterEntry extends FinalReviewAction {
  open: boolean;
  workflowComplete: boolean;
}

export interface FinalReviewRegister {
  entries: FinalReviewRegisterEntry[];
  currentRequirements: number;
  closed: number;
  pending: number;
  awaitingClient: number;
  underReview: number;
  documented: number;
  workflowComplete: number;
}

function isIsoDateTime(value: string) {
  if (!value) return false;
  const date = new Date(value);
  return !Number.isNaN(date.getTime()) && date.toISOString() === value;
}

export function finalReviewRequirementDigest(requirement: ClientMissingRequirement) {
  return sha256Hex(
    canonicalStringify({
      id: requirement.id,
      area: requirement.area,
      item: requirement.item,
      detail: requirement.detail,
      requiredAction: requirement.requiredAction,
      responsibleParty: requirement.responsibleParty,
    }),
  );
}

export function validFinalReviewAction(value: unknown): value is FinalReviewAction {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const action = value as Record<string, unknown>;
  const stringFields = [
    "requirementId",
    "requirementDigest",
    "area",
    "item",
    "detail",
    "requiredAction",
    "responsibleParty",
    "status",
    "response",
    "evidence",
    "owner",
    "updatedAt",
    "closedAt",
  ];
  if (!stringFields.every((field) => typeof action[field] === "string")) return false;
  const status = action["status"] as FinalReviewStatus;
  const area = action["area"] as ClientMissingRequirement["area"];
  const responsibleParty = action[
    "responsibleParty"
  ] as ClientMissingRequirement["responsibleParty"];
  const requirement: ClientMissingRequirement = {
    id: String(action["requirementId"]),
    area,
    item: String(action["item"]),
    detail: String(action["detail"]),
    requiredAction: String(action["requiredAction"]),
    responsibleParty,
  };
  const documentedComplete = Boolean(
    String(action["response"]).trim() &&
    String(action["evidence"]).trim() &&
    String(action["owner"]).trim(),
  );
  return (
    Boolean(action["requirementId"]) &&
    [
      "القوائم المالية",
      "تصنيف الحسابات",
      "التدفقات النقدية",
      "الإيضاحات",
      "الزكاة",
      "الاعتماد",
    ].includes(area) &&
    ["فريق الإعداد", "العميل / فريق الإعداد", "المختص الزكوي"].includes(responsibleParty) &&
    /^[a-f0-9]{64}$/.test(String(action["requirementDigest"])) &&
    finalReviewRequirementDigest(requirement) === action["requirementDigest"] &&
    Object.hasOwn(FINAL_REVIEW_STATUSES, status) &&
    (status !== "documented" || documentedComplete) &&
    (status === "closed" ? Boolean(action["closedAt"]) : !action["closedAt"]) &&
    Number.isInteger(action["revision"]) &&
    Number(action["revision"]) >= 1 &&
    isIsoDateTime(String(action["updatedAt"])) &&
    (!action["closedAt"] || isIsoDateTime(String(action["closedAt"])))
  );
}

function actionFromRequirement(
  requirement: ClientMissingRequirement,
  now: string,
): FinalReviewAction {
  return {
    requirementId: requirement.id,
    requirementDigest: finalReviewRequirementDigest(requirement),
    area: requirement.area,
    item: requirement.item,
    detail: requirement.detail,
    requiredAction: requirement.requiredAction,
    responsibleParty: requirement.responsibleParty,
    status: "pending",
    response: "",
    evidence: "",
    owner: "",
    revision: 1,
    updatedAt: now,
    closedAt: "",
  };
}

/**
 * يزامن سجل المراجعة مع الاستثناءات المشتقة من المحرك.
 * زوال الاستثناء يغلقه آلياً، وعودته أو تغير مضمونه يعيدان فتحه دون حذف أثر المتابعة السابق.
 */
export function syncFinalReviewActions(
  requirements: ClientMissingRequirement[],
  actions: FinalReviewAction[],
  now = new Date().toISOString(),
) {
  const requirementIds = new Set(requirements.map((requirement) => requirement.id));
  const existingById = new Map(actions.map((action) => [action.requirementId, action]));
  const current = requirements.map((requirement) => {
    const existing = existingById.get(requirement.id);
    if (!existing) return actionFromRequirement(requirement, now);
    const digest = finalReviewRequirementDigest(requirement);
    const reopened = existing.status === "closed" || existing.requirementDigest !== digest;
    if (!reopened) return existing;
    return {
      ...existing,
      requirementDigest: digest,
      area: requirement.area,
      item: requirement.item,
      detail: requirement.detail,
      requiredAction: requirement.requiredAction,
      responsibleParty: requirement.responsibleParty,
      status: "pending" as const,
      revision: existing.revision + 1,
      updatedAt: now,
      closedAt: "",
    };
  });
  const history = actions
    .filter((action) => !requirementIds.has(action.requirementId))
    .map((action) =>
      action.status === "closed"
        ? action
        : { ...action, status: "closed" as const, updatedAt: now, closedAt: now },
    );
  const next = [...current, ...history];
  return canonicalStringify(next) === canonicalStringify(actions) ? actions : next;
}

export function updateFinalReviewAction(
  actions: FinalReviewAction[],
  requirementId: string,
  patch: Partial<Pick<FinalReviewAction, "status" | "response" | "evidence" | "owner">>,
  now = new Date().toISOString(),
) {
  return actions.map((action) => {
    if (action.requirementId !== requirementId || action.status === "closed") return action;
    const next = { ...action, ...patch, updatedAt: now, closedAt: "" };
    if (
      next.status === "documented" &&
      (!next.response.trim() || !next.evidence.trim() || !next.owner.trim())
    )
      throw new Error("توثيق المعالجة يتطلب الإجراء المنفذ ومرجع الإثبات واسم المسؤول");
    return next;
  });
}

export function finalReviewRegister(
  requirements: ClientMissingRequirement[],
  actions: FinalReviewAction[],
): FinalReviewRegister {
  const openIds = new Set(requirements.map((requirement) => requirement.id));
  const entries = actions.map((action): FinalReviewRegisterEntry => {
    const open = openIds.has(action.requirementId);
    return {
      ...action,
      open,
      workflowComplete:
        !open ||
        (action.status === "documented" &&
          Boolean(action.response.trim() && action.evidence.trim() && action.owner.trim())),
    };
  });
  const count = (status: FinalReviewStatus) =>
    entries.filter((entry) => entry.open && entry.status === status).length;
  return {
    entries,
    currentRequirements: entries.filter((entry) => entry.open).length,
    closed: entries.filter((entry) => !entry.open || entry.status === "closed").length,
    pending: count("pending"),
    awaitingClient: count("awaitingClient"),
    underReview: count("underReview"),
    documented: count("documented"),
    workflowComplete: entries.filter((entry) => entry.workflowComplete).length,
  };
}

type Row = (string | number)[];

function sheetFrom(rows: Row[], widths: number[]) {
  const sheet = XLSX.utils.aoa_to_sheet(rows);
  sheet["!cols"] = widths.map((width) => ({ wch: width }));
  return sheet;
}

function registerRows(entries: FinalReviewRegisterEntry[]): Row[] {
  return [
    [
      "الحالة النظامية",
      "حالة المتابعة",
      "المجال",
      "البند",
      "تفصيل الاستثناء",
      "الإجراء المطلوب",
      "المسؤول المطلوب",
      "مسؤول المتابعة",
      "المعالجة المنفذة",
      "مرجع الإثبات",
      "رقم المراجعة",
      "آخر تحديث",
      "تاريخ الإغلاق",
    ],
    ...entries.map((entry) => [
      entry.open ? "مفتوح من ضوابط النظام" : "مغلق بعد زوال الاستثناء",
      FINAL_REVIEW_STATUSES[entry.status],
      entry.area,
      entry.item,
      entry.detail,
      entry.requiredAction,
      entry.responsibleParty,
      entry.owner || "—",
      entry.response || "—",
      entry.evidence || "—",
      entry.revision,
      entry.updatedAt,
      entry.closedAt || "—",
    ]),
  ];
}

export function buildFinalReviewWorkbook(
  company: CompanyProfile,
  requirements: ClientMissingRequirement[],
  actions: FinalReviewAction[],
) {
  const register = finalReviewRegister(requirements, actions);
  const summaryRows: Row[] = [
    [company.name || "—"],
    [`السجل التجاري: ${company.crNumber || "—"} · الرقم الضريبي: ${company.vatNumber || "—"}`],
    [`سجل المراجعة النهائية · الفترة من ${company.periodStart} إلى ${company.periodEnd}`],
    [""],
    ["المتطلبات النظامية المفتوحة", register.currentRequirements],
    ["لم يبدأ", register.pending],
    ["بانتظار العميل", register.awaitingClient],
    ["قيد المراجعة", register.underReview],
    ["موثقة مع بقاء الاستثناء", register.documented],
    ["سجل البنود المغلقة", register.closed],
    [""],
    [
      "ضابط مهم",
      "تغيير حالة المتابعة أو توثيق المعالجة لا يغلق الاستثناء النظامي؛ يغلق فقط بعد تصحيح مصدره واجتياز فحص الجاهزية.",
    ],
  ];
  const workbook = XLSX.utils.book_new();
  workbook.Workbook = { Views: [{ RTL: true }] };
  XLSX.utils.book_append_sheet(workbook, sheetFrom(summaryRows, [38, 96]), "ملخص المراجعة");
  XLSX.utils.book_append_sheet(
    workbook,
    sheetFrom(registerRows(register.entries), [24, 25, 24, 38, 72, 72, 26, 26, 72, 50, 14, 28, 28]),
    "السجل الكامل",
  );
  XLSX.utils.book_append_sheet(
    workbook,
    sheetFrom(
      registerRows(register.entries.filter((entry) => entry.open)),
      [24, 25, 24, 38, 72, 72, 26, 26, 72, 50, 14, 28, 28],
    ),
    "المتطلبات المفتوحة",
  );
  XLSX.utils.book_append_sheet(
    workbook,
    sheetFrom(
      registerRows(register.entries.filter((entry) => !entry.open)),
      [24, 25, 24, 38, 72, 72, 26, 26, 72, 50, 14, 28, 28],
    ),
    "سجل الإغلاق",
  );
  return workbook;
}

export function exportFinalReviewWorkbook(
  company: CompanyProfile,
  requirements: ClientMissingRequirement[],
  actions: FinalReviewAction[],
) {
  XLSX.writeFile(
    buildFinalReviewWorkbook(company, requirements, actions),
    `سجل-المراجعة-النهائية-${company.fiscalYear || ""}.xlsx`,
  );
}
