import { BadgeCheck, Ticket } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export type DigitalPermitData = {
  id: string;
  daily_no: number;
  permit_date: string;
  student_name: string;
  class_name?: string | null;
  kind: string;
  justified: boolean;
  reason: string | null;
  period: string | null;
  entry_time: string;
};

const time = (iso: string) => new Date(iso).toLocaleTimeString("ar-DZ", { hour: "2-digit", minute: "2-digit" });

/** On-screen official entry slip shown to the student, parent, teacher and class rep. */
export function DigitalPermit({ p }: { p: DigitalPermitData }) {
  return (
    <div dir="rtl" className="space-y-2 rounded-xl border-2 border-primary/60 bg-card p-4 text-sm shadow-xs">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <p className="flex min-w-0 items-center gap-2 font-bold"><Ticket className="h-5 w-5 shrink-0 text-primary" /><span className="truncate">تصريح دخول رقمي</span></p>
        <Badge className="shrink-0">رقم {p.daily_no}</Badge>
      </div>
      <p>التلميذ(ة): <b>{p.student_name}</b>{p.class_name ? <> — <b>{p.class_name}</b></> : null}</p>
      <p>التاريخ: <span dir="ltr">{p.permit_date}</span> — ساعة الدخول: <span dir="ltr">{time(p.entry_time)}</span>{p.period ? ` — الحصة ${p.period}` : ""}</p>
      <p>النوع: {p.kind === "late" ? "تأخر" : "بعد غياب"}</p>
      <Badge variant={p.justified ? "secondary" : "destructive"}>{p.justified ? `مبرر: ${p.reason ?? ""}` : "غير مبرر — مسموح بالدخول"}</Badge>
      <p className="flex items-center gap-1 pt-1 text-xs text-muted-foreground"><BadgeCheck className="h-4 w-4 text-primary" /> صادر رسمياً عن الإدارة — مسجّل في النظام ولا يمكن تعديله</p>
    </div>
  );
}
