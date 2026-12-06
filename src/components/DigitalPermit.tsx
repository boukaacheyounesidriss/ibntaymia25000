import { BadgeCheck, Ticket } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useTranslation } from "react-i18next";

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

const time = (iso: string) => new Date(iso).toLocaleTimeString("ar-DZ", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Algiers" });

/** On-screen official entry slip shown to the student, parent, teacher and class rep. */
export function DigitalPermit({ p }: { p: DigitalPermitData }) {
  const { t, i18n } = useTranslation();
  return (
    <div dir={i18n.dir()} className="space-y-2 rounded-lg border-2 border-primary/60 bg-card p-4 text-sm shadow-xs">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <p className="flex min-w-0 items-center gap-2 font-bold"><Ticket className="h-5 w-5 shrink-0 text-primary" /><span className="truncate">{t("digital.permit_title")}</span></p>
        <Badge className="shrink-0">{t("digital.permit_number", { number: p.daily_no })}</Badge>
      </div>
      <p>{t("digital.student")}: <b>{p.student_name}</b>{p.class_name ? <> — <b>{p.class_name}</b></> : null}</p>
      <p>{t("digital.absence_date")}: <span dir="ltr">{p.permit_date}</span> — {t("digital.entry_time")}: <span dir="ltr">{time(p.entry_time)}</span>{p.period ? ` — ${t("digital.period")} ${p.period}` : ""}</p>
      <p>{t("digital.permit_kind")}: {t(p.kind === "late" ? "digital.late" : "digital.permit_absence")}</p>
      <Badge className="h-auto max-w-full whitespace-normal break-words text-start" variant={p.justified ? "secondary" : "destructive"}>{p.justified ? t("digital.justified", { reason: p.reason ?? "" }) : t("digital.entry_unjustified")}</Badge>
      <p className="flex items-center gap-1 pt-1 text-xs text-muted-foreground"><BadgeCheck className="h-4 w-4 text-primary" /> {t("digital.official_permit")}</p>
    </div>
  );
}
