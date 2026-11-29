import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/use-auth";
import { friendlyError } from "@/lib/friendly-error";
import { attendanceEditState } from "@/lib/attendance-edit-policy";
import { usePermission } from "@/lib/permissions";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/dashboard/my-sessions")({
  head: () => ({
    meta: [
      { title: "حصصي المسجلة — إداروم" },
      { name: "description", content: "مراجعة الأستاذ لحضور الحصص التي سجلها وتعديلها مرة واحدة." },
      { property: "og:title", content: "حصصي المسجلة — إداروم" },
      { property: "og:description", content: "مراجعة الأستاذ لحضور الحصص التي سجلها وتعديلها مرة واحدة." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MySessions,
});

type Rec = { student_id: string; status: string; students: { full_name: string } | null };
type Sess = { id: string; session_date: string; period: string | null; subject: string | null; teacher_edit_count: number; created_at: string; classes: { name: string } | null; attendance_records: Rec[] };
const NEXT: Record<string, string> = { present: "absent", absent: "late", late: "present" };

function MySessions() {
  const { user } = useAuth();
  const { t } = useTranslation();
  const [page, setPage] = useState(0);
  const qc = useQueryClient();
  const mayOverrideLate = usePermission("attendance.override_late", user?.id);
  const mayEdit = usePermission("attendance.edit_after_save", user?.id);
  const { data: limits } = useQuery({
    queryKey: ["edit-limits"],
    queryFn: async () => {
      const { data, error } = await supabase.from("access_settings").select("key,value").in("key", ["attendance_teacher_max_edits", "attendance_edit_window_hours"]);
      if (error) throw error;
      const m = Object.fromEntries((data ?? []).map((r) => [r.key, Number(r.value)]));
      return { max: m["attendance_teacher_max_edits"] ?? 1, hours: m["attendance_edit_window_hours"] ?? 0 };
    },
  });
  const { data: sessions = [], isLoading, error } = useQuery({
    queryKey: ["my-sessions", user?.id, page],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from("attendance_sessions")
        .select("id,session_date,period,subject,teacher_edit_count,created_at,classes(name),attendance_records(student_id,status,students(full_name))")
        .eq("teacher_id", user?.id ?? "").order("created_at", { ascending: false }).range(page * 30, page * 30 + 29);
      if (error) throw error;
      return (data ?? []) as unknown as Sess[];
    },
  });
  const [open, setOpen] = useState<string | null>(null);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  async function saveEdit(s: Sess) {
    const changes = s.attendance_records.filter((r) => draft[r.student_id] && draft[r.student_id] !== r.status)
      .map((r) => ({ student_id: r.student_id, status: draft[r.student_id] ?? r.status }));
    if (!changes.length) return toast.message(t("sessionReview.noChanges"));
    if (!confirm(t("sessionReview.confirm", { count: changes.length }))) return;
    setBusy(true);
    const { error } = await supabase.rpc("teacher_edit_attendance", { _session: s.id, _changes: changes });
    setBusy(false);
    if (error) return toast.error(friendlyError(error));
    toast.success(t("sessionReview.saved"));
    setOpen(null); setDraft({});
    void qc.invalidateQueries({ queryKey: ["my-sessions"] });
  }

  return (
    <div className="mx-auto max-w-2xl space-y-3 pb-24">
      <h1 className="font-display text-2xl font-bold">{t("nav.my_sessions")}</h1>
      <p className="text-sm text-muted-foreground">
        {limits && t(limits.hours > 0 ? "sessionReview.limits" : "sessionReview.unlimitedTime", limits)}
      </p>
      {isLoading && <p className="text-sm text-muted-foreground">{t("pageRules.loading")}</p>}
      {!isLoading && !error && !sessions.length && <p className="text-sm text-muted-foreground">{t("sessionReview.empty")}</p>}
      {error && <p className="text-destructive">{t("sessionReview.failed")}: {friendlyError(error)}</p>}
      {sessions.map((s) => {
        const absent = s.attendance_records.filter((r) => r.status === "absent").length;
        const late = s.attendance_records.filter((r) => r.status === "late").length;
        const policy = attendanceEditState(s.created_at, s.teacher_edit_count, limits ?? { max: 1, hours: 0 });
        const expired = policy.expired;
        const used = policy.exhausted;
        const canEdit = !!limits && mayEdit === true && policy.canEdit;
        return (
          <Card key={s.id}>
            <CardContent className="space-y-2 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-medium">{s.classes?.name} · {s.subject}</div>
                <div className="text-xs text-muted-foreground">{s.session_date} {s.period ? `· ${s.period}` : ""}</div>
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                <Badge variant="destructive">{absent} {t("sessionReview.absent")}</Badge>
                <Badge variant="secondary">{late} {t("sessionReview.late")}</Badge>
                {used ? <Badge variant="outline">{t("sessionReview.used")}</Badge> : expired ? <Badge variant="outline">{t("sessionReview.expired")}</Badge> : <Badge>{t(canEdit ? "sessionReview.editable" : "sessionReview.readOnly")}</Badge>}
              </div>
              <Button size="sm" variant="outline" className="w-full" onClick={() => { setOpen(open === s.id ? null : s.id); setDraft({}); }}>
                {t(open === s.id ? "sessionReview.hide" : canEdit ? "sessionReview.edit" : "sessionReview.view")}
              </Button>
              {open === s.id && (
                <div className="space-y-1">
                  {s.attendance_records.map((r) => {
                    const st = draft[r.student_id] ?? r.status;
                    return (
                      <Button variant="outline" key={r.student_id} type="button" disabled={!canEdit || (r.status === "late" && mayOverrideLate !== true)}
                        onClick={() => setDraft((d) => ({ ...d, [r.student_id]: NEXT[st] ?? "present" }))}
                        className="flex min-h-11 w-full items-center justify-between h-auto whitespace-normal rounded-md border px-3 text-start text-sm disabled:opacity-80">
                        <span className="min-w-0 break-words">{r.students?.full_name}</span>
                        <span className={`shrink-0 ${st === "absent" ? "text-destructive" : st === "late" ? "text-primary" : "text-muted-foreground"}`}>{t(`sessionReview.${st}`)}</span>
                      </Button>
                    );
                  })}
                  {canEdit && <Button className="w-full" disabled={busy} onClick={() => void saveEdit(s)}>{t("sessionReview.save")}</Button>}
                </div>
              )}
            </CardContent>
          </Card>
        );
      })}
      <div className="flex justify-between gap-3">
        <Button variant="outline" disabled={page === 0 || isLoading} onClick={() => { setPage((p) => p - 1); setOpen(null); }}>{t("sessionReview.previous")}</Button>
        <Button variant="outline" disabled={sessions.length < 30 || isLoading} onClick={() => { setPage((p) => p + 1); setOpen(null); }}>{t("sessionReview.next")}</Button>
      </div>
    </div>
  );
}
