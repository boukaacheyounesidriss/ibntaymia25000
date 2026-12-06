import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Activity, History, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { activityName, auditSummary, summaryStudentId } from "@/lib/activity-data";

export const Route = createFileRoute("/dashboard/activity")({
  component: ActivityPage,
  head: () => ({ meta: [{ title: "النشاط الحي وسجل العمليات — إداروم" }, { name: "description", content: "متابعة الحسابات النشطة وسجل عمليات الحضور الموثق لصاحب المؤسسة." }, { property: "og:title", content: "النشاط الحي وسجل العمليات — إداروم" }, { property: "og:description", content: "متابعة الحسابات النشطة وسجل العمليات الموثق في إداروم." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
});

type Presence = { user_id: string; last_seen: string; current_path: string | null; user_agent: string | null };
type Audit = { id: number; actor_id: string | null; action: string; table_name: string; row_id: string | null; summary: Record<string, unknown>; created_at: string };

const TABLE_LABEL: Record<string, string> = {
  attendance_records: "سجل حضور تلميذ",
  attendance_sessions: "حصة حضور",
  entry_permits: "تصريح دخول",
  absence_justifications: "طلب تبرير",
};
const ACTION_LABEL: Record<string, string> = { insert: "تسجيل", update: "تعديل", delete: "حذف", reset: "تصفير الغياب", review: "قرار تبرير" };
const STATUS_LABEL: Record<string, string> = { present: "حاضر", absent: "غائب", late: "متأخر", excused: "بعذر", approved: "مقبول", rejected: "مرفوض", needs_original: "مطلوب الأصل", pending: "قيد المراجعة" };

const fmt = (iso: string) => Number.isNaN(Date.parse(iso)) ? "—" : new Date(iso).toLocaleString("ar-DZ", { dateStyle: "short", timeStyle: "medium" });
const ago = (iso: string) => {
  const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  return s < 60 ? "الآن" : s < 3600 ? `منذ ${Math.round(s / 60)} د` : `منذ ${Math.round(s / 3600)} سا`;
};
const device = (ua: string | null) => (!ua ? "—" : /iphone|ipad/i.test(ua) ? "iPhone" : /android/i.test(ua) ? "Android" : "حاسوب");

function ActivityPage() {
  const [q, setQ] = useState("");
  const presence = useQuery({
    queryKey: ["owner-presence"],
    refetchInterval: 30_000,
    queryFn: async () => {
      const since = new Date(Date.now() - 24 * 3600_000).toISOString();
      const { data, error } = await supabase.from("user_presence").select("*").gte("last_seen", since).order("last_seen", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Presence[];
    },
  });
  const audit = useQuery({
    queryKey: ["owner-audit"],
    refetchInterval: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase.from("activity_audit_log").select("*").order("created_at", { ascending: false }).limit(300);
      if (error) throw error;
      return (data ?? []).map((r) => ({ ...r, summary: auditSummary(r.summary) })) as Audit[];
    },
  });

  const userIds = useMemo(() => {
    const s = new Set<string>();
    presence.data?.forEach((p) => s.add(p.user_id));
    audit.data?.forEach((a) => a.actor_id && s.add(a.actor_id));
    return [...s];
  }, [presence.data, audit.data]);
  const studentIds = useMemo(() => [...new Set((audit.data ?? []).map((a) => summaryStudentId(a.summary)).filter(Boolean) as string[])], [audit.data]);

  const names = useQuery({
    queryKey: ["owner-activity-names-v2", userIds, studentIds],
    enabled: userIds.length + studentIds.length > 0,
    queryFn: async () => {
      const [p, s] = await Promise.all([
        userIds.length ? supabase.from("profiles").select("id, full_name").in("id", userIds) : Promise.resolve({ data: [] }),
        studentIds.length ? supabase.from("students").select("id, full_name").in("id", studentIds) : Promise.resolve({ data: [] }),
      ]);
      const m: Record<string, string> = {};
      (p.data ?? []).forEach((r: { id: string; full_name: string | null }) => r.full_name && (m[r.id] = r.full_name));
      (s.data ?? []).forEach((r: { id: string; full_name: string }) => m[r.id] = r.full_name);
      return m;
    },
  });
  const nm = (id: string | null | undefined) => activityName(names.data, id);

  const online = (presence.data ?? []).filter((p) => Date.now() - new Date(p.last_seen).getTime() < 3 * 60_000);
  const recent = (presence.data ?? []).filter((p) => !online.includes(p));
  const filtered = (audit.data ?? []).filter((a) => {
    if (!q.trim()) return true;
    const text = `${nm(a.actor_id)} ${nm(summaryStudentId(a.summary))} ${TABLE_LABEL[a.table_name] ?? ""} ${ACTION_LABEL[a.action] ?? ""}`;
    return text.includes(q.trim());
  });

  const describe = (a: Audit) => {
    const s = auditSummary(a.summary);
    if (a.action === "reset") return `حذف ${s.sessions ?? 0} حصة من ${s.from} إلى ${s.to}${s.class_id ? " لقسم محدد" : " لكل الأقسام"}`;
    const parts: string[] = [];
    if (s.student_id) parts.push(nm(s.student_id as string));
    if (s.old_status && s.status && s.old_status !== s.status) parts.push(`${STATUS_LABEL[s.old_status as string] ?? s.old_status} ← ${STATUS_LABEL[s.status as string] ?? s.status}`);
    else if (s.status) parts.push(STATUS_LABEL[s.status as string] ?? String(s.status));
    if (s.justified) parts.push("مبرَّر");
    if (s.date) parts.push(String(s.date));
    if (s.subject) parts.push(String(s.subject));
    if (s.reason) parts.push(String(s.reason));
    return parts.join(" · ");
  };

  return (
    <div className="space-y-6">
      <PageHeader title="النشاط الحي وسجل العمليات" description="خاص بصاحب المؤسسة: من متصل الآن، وماذا يفعل، ومن سجّل أو عدّل كل غياب." />
      {(presence.error || audit.error || names.error) && <div className="rounded-md border border-destructive p-3 text-sm"><p>تعذّر تحميل بعض البيانات. لم تتغيّر صلاحيات حسابك.</p><Button variant="outline" onClick={() => { void presence.refetch(); void audit.refetch(); void names.refetch(); }}>إعادة المحاولة</Button></div>}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2 text-lg"><Activity className="h-5 w-5 text-primary" /> متصلون الآن ({online.length})</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {online.length === 0 && <p className="text-sm text-muted-foreground">لا يوجد أحد متصل حالياً.</p>}
            {online.map((p) => (
              <div key={p.user_id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-md border p-2">
                <div className="min-w-0">
                  <div className="truncate font-medium">{nm(p.user_id)}</div>
                  <div className="truncate text-xs text-muted-foreground" dir="ltr">{p.current_path}</div>
                </div>
                <Badge variant="secondary" className="shrink-0">{device(p.user_agent)} · {ago(p.last_seen)}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2 text-lg"><Users className="h-5 w-5" /> نشطون خلال 24 ساعة ({recent.length})</CardTitle></CardHeader>
          <CardContent className="max-h-80 space-y-2 overflow-y-auto">
            {recent.map((p) => (
              <div key={p.user_id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 text-sm">
                <span className="truncate">{nm(p.user_id)}</span>
                <span className="shrink-0 text-xs text-muted-foreground">{ago(p.last_seen)}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
      <Card>
        <CardHeader className="space-y-3">
          <CardTitle className="flex items-center gap-2 text-lg"><History className="h-5 w-5" /> سجل العمليات (آخر 300)</CardTitle>
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحث باسم الحساب أو التلميذ أو نوع العملية" />
        </CardHeader>
        <CardContent className="space-y-2">
          {audit.isLoading && <p className="text-sm text-muted-foreground">جارٍ التحميل...</p>}
          {audit.error && <p className="text-sm text-destructive">تعذّر تحميل السجل.</p>}
          {!audit.isLoading && filtered.length === 0 && <p className="text-sm text-muted-foreground">لا توجد عمليات.</p>}
          {filtered.map((a) => (
            <div key={a.id} className="rounded-md border p-2 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={a.action === "delete" || a.action === "reset" ? "destructive" : "outline"}>{ACTION_LABEL[a.action] ?? a.action}</Badge>
                <span className="font-medium">{TABLE_LABEL[a.table_name] ?? a.table_name}</span>
                <span className="ms-auto text-xs text-muted-foreground">{fmt(a.created_at)}</span>
              </div>
              <div className="mt-1 text-muted-foreground">بواسطة: <span className="text-foreground">{nm(a.actor_id)}</span></div>
              <div className="mt-1 break-words">{describe(a)}</div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
