import { useState } from "react";
import { Save, RotateCcw, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { ACCOUNT_TYPES, TAX_CLASSIFICATIONS, zakatClassificationsForType, type AccountType } from "@/lib/accounting";
import { type TypeClassificationDefaults, type TypeClassificationDefault } from "@/lib/type-classification-defaults";

export function TypeClassificationSettings({ defaults, companyName, onClose, onSave }: { defaults: TypeClassificationDefaults; companyName: string; onClose: () => void; onSave: (defaults: TypeClassificationDefaults, applyExisting: boolean) => boolean }) {
  const [draft, setDraft] = useState(defaults);
  const change = (type: AccountType, patch: Partial<TypeClassificationDefault>) => setDraft((current) => ({ ...current, [type]: { taxClass: "", zakatClass: "unclassified", ...current[type], ...patch } }));
  const save = (apply: boolean) => { if (onSave(draft, apply)) onClose(); };
  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent dir="rtl" className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-4xl overflow-y-auto rounded-lg p-5 text-foreground">
      <div className="space-y-2 pr-7">
        <DialogTitle className="flex items-center gap-2 text-right leading-normal"><SlidersHorizontal className="size-5 text-brand" />إعدادات التصنيف الافتراضي</DialogTitle>
        <DialogDescription className="text-right">{companyName || "المنشأة الحالية"} — قواعد محفوظة على هذا الجهاز. التصنيفات المقترحة تحتاج مراجعة مهنية.</DialogDescription>
      </div>
      <div className="grid gap-1">
        <div className="hidden grid-cols-3 gap-4 border-b border-border pb-2 text-sm font-bold sm:grid"><span>نوع الحساب</span><span>التصنيف الضريبي الافتراضي</span><span>التصنيف الزكوي الافتراضي</span></div>
        {ACCOUNT_TYPES.map(({ value: type, label }) => <div key={type} className="grid gap-3 border-b border-border py-3 sm:grid-cols-3 sm:items-center">
          <span className="text-sm font-bold">{label}</span>
          <label className="min-w-0"><span className="mb-1 block text-xs text-muted-foreground sm:hidden">التصنيف الضريبي</span><select aria-label={`التصنيف الضريبي الافتراضي — ${label}`} value={draft[type]?.taxClass ?? ""} onChange={(event) => change(type, { taxClass: event.target.value as TypeClassificationDefault["taxClass"] })} className="w-full min-w-0 rounded-md border border-input bg-background p-2 text-sm">
            <option value="">بدون قاعدة افتراضية</option>{Object.entries(TAX_CLASSIFICATIONS).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
          </select></label>
          <label className="min-w-0"><span className="mb-1 block text-xs text-muted-foreground sm:hidden">التصنيف الزكوي</span><select aria-label={`التصنيف الزكوي الافتراضي — ${label}`} value={draft[type]?.zakatClass ?? "unclassified"} onChange={(event) => change(type, { zakatClass: event.target.value as TypeClassificationDefault["zakatClass"] })} className="w-full min-w-0 rounded-md border border-input bg-background p-2 text-sm">
            {zakatClassificationsForType(type).map(([key, definition]) => <option key={key} value={key}>{key === "unclassified" ? "بدون قاعدة افتراضية" : definition.label}</option>)}
          </select></label>
        </div>)}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => save(true)}><Save />حفظ وتعبئة التصنيفات الناقصة</Button>
        <Button variant="outline" onClick={() => save(false)}>حفظ للقادم فقط</Button>
        <Button variant="ghost" onClick={() => setDraft({})}><RotateCcw />مسح القواعد</Button>
      </div>
    </DialogContent>
  </Dialog>;
}