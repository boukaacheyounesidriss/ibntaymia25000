import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Search, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

type Hit = { id: string; full_name: string; classes: { name: string } | null };
type Rec = { id: string; status: string; justified_at: string | null; justification_note: string | null; attendance_sessions: { session_date: string; period: string | null; subject: string | null } | null };

const LABEL: Record<string, string> = { absent: "غائب", late: "متأخر", excused: "بعذر" };

/** Finds any student by name and shows every recorded absence and lateness, grouped by day. */
export function AbsenceSearchPanel() {
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<Hit | null>(null);
  const term = q.trim();

  const hits = useQuery({
    queryKey: ["absence-search", term],
    enabled: term.length >= 2 && !picked,
    queryFn: async () => {
      const { data, error } = await supabase.from("students").select("id, full_name, classes(name)").ilike("full_name", `%${term}%`).order("full_name").limit(15);
      if (error) throw error;
      return (data ?? []) as unknown as Hit[];
    },
  });

  const history = useQuery({
    queryKey: ["absence-history", picked?.id],
    enabled: Boolean(picked),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("attendance_records")
        .select("id, status, justified_at, justification_note, attendance_sessions!inner(session_date, period, subject)")
        .eq("student_id", picked!.id)
        .in("status", ["absent", "late", "excused"])
        .order("session_date", { referencedTable: "attendance_sessions", ascending: false })
        .limit(500);
      if (error) throw error;
      return (data ?? []) as unknown as Rec[];
    },
  });

  const days = new Map<string, Rec[]>();
  (history.data ?? [])
    .slice()
    .sort((a, b) => (b.attendance_sessions?.session_date ?? "").localeCompare(a.attendance_sessions?.session_date ?? ""))
    .forEach((r) => {
      const d = r.attendance_sessions?.session_date ?? "—";
      days.set(d, [...(days.get(d) ?? []), r]);
    });
  const all = history.data ?? [];
  const absent = all.filter((r) => r.status === "absent");
  const unjustDays = new Set(absent.filter((r) => !r.justified_at).map((r) => r.attendance_sessions?.session_date)).size;

  return (
    <Card>
      <CardHeader className="space-y-3">
        <CardTitle className="flex items-center gap-2 text-lg"><Search className="h-5 w-5" /> البحث عن تلميذ غائب</CardTitle>
        {picked ? (
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-md border bg-muted/40 p-2">
            <div className="min-w-0"><div className="truncate font-semibold">{picked.full_name}</div><div className="text-xs text-muted-foreground">{picked.classes?.name ?? "—"}</div></div>
            <Button size="sm" variant="ghost" className="shrink-0" onClick={() => { setPicked(null); setQ(""); }}><X className="h-4 w-4" /> بحث جديد</Button>
          </div>
        ) : (
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="اكتب حرفين على الأقل من اسم التلميذ" aria-label="بحث عن تلميذ" />
        )}
      </CardHeader>
      <CardContent className="space-y-3">
        {!picked && term.length >= 2 && (
          <div className="space-y-1">
            {hits.isLoading && <p className="text-sm text-muted-foreground">جارٍ البحث...</p>}
            {hits.data?.length === 0 && <p className="text-sm text-muted-foreground">لا يوجد تلميذ بهذا الاسم.</p>}
            {hits.data?.map((h) => (
              <button key={h.id} type="button" onClick={() => setPicked(h)} className="flex w-full items-center justify-between gap-2 rounded-md border p-2 text-start hover:bg-muted">
                <span className="min-w-0 truncate">{h.full_name}</span>
                <span className="shrink-0 text-xs text-muted-foreground">{h.classes?.name ?? "—"}</span>
              </button>
            ))}
          </div>
        )}
        {picked && (
          <>
            {history.isLoading && <p className="text-sm text-muted-foreground">جارٍ تحميل السجل...</p>}
            {history.error && <p className="text-sm text-destructive">تعذّر تحميل سجل الغياب.</p>}
            {history.data && (
              <div className="grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
                <Stat label="حصص غياب" value={absent.length} />
                <Stat label="أيام غير مبرَّرة" value={unjustDays} />
                <Stat label="تأخرات" value={all.filter((r) => r.status === "late").length} />
                <Stat label="مبرَّرة" value={all.filter((r) => r.justified_at || r.status === "excused").length} />
              </div>
            )}
            {history.data?.length === 0 && <p className="text-sm text-muted-foreground">لا توجد غيابات أو تأخرات مسجلة لهذا التلميذ.</p>}
            {[...days.entries()].map(([d, recs]) => (
              <div key={d} className="rounded-md border p-2">
                <div className="mb-1 font-medium">{d}</div>
                <div className="space-y-1">
                  {recs.map((r) => (
                    <div key={r.id} className="flex flex-wrap items-center gap-2 text-sm">
                      <Badge variant={r.status === "absent" && !r.justified_at ? "destructive" : "secondary"}>{LABEL[r.status] ?? r.status}</Badge>
                      <span>{r.attendance_sessions?.period ?? "—"}</span>
                      <span className="text-muted-foreground">{r.attendance_sessions?.subject ?? ""}</span>
                      <span className="ms-auto text-xs">{r.justified_at ? `مبرَّر: ${r.justification_note ?? ""}` : r.status === "excused" ? "" : "غير مبرَّر"}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </>
        )}
      </CardContent>
    </Card>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return <div className="rounded-md border p-2"><div className="text-xl font-bold">{value}</div><div className="text-xs text-muted-foreground">{label}</div></div>;
}
