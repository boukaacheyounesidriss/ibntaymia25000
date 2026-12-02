import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { friendlyError } from "@/lib/friendly-error";

/** Owner (or an account the owner granted attendance.reset) wipes attendance for a date range; the database re-checks the right. */
export function AttendanceResetDialog() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [cls, setCls] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const classes = useQuery({
    queryKey: ["reset-classes"],
    enabled: open,
    queryFn: async () => (await supabase.from("classes").select("id, name").order("name")).data ?? [],
  });
  const run = async () => {
    setBusy(true);
    const { data, error } = await supabase.rpc("reset_attendance", { _from: from, _to: to, _class: (cls || null) as string, _confirm: confirm.trim() });
    setBusy(false);
    if (error) return toast.error(friendlyError(error));
    toast.success(`تم تصفير ${data ?? 0} حصة حضور`);
    setOpen(false); setConfirm("");
    qc.invalidateQueries();
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="destructive" size="sm"><Trash2 className="h-4 w-4" /> تصفير الغياب</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>تصفير ومسح سجلات الحضور والغياب</DialogTitle></DialogHeader>
        <div className="space-y-3 text-sm">
          <p className="rounded-md bg-destructive/10 p-2 text-destructive">تُحذف كل حصص الحضور وسجلاتها في الفترة المحددة نهائياً. لا يمكن التراجع، وتُوثَّق العملية باسمك في سجل العمليات. يُنصح بتصدير نسخة احتياطية قبلها.</p>
          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1">من<Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
            <label className="space-y-1">إلى<Input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
          </div>
          <label className="block space-y-1">القسم
            <select className="h-10 w-full rounded-md border bg-background px-2" value={cls} onChange={(e) => setCls(e.target.value)}>
              <option value="">كل الأقسام</option>
              {classes.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <label className="block space-y-1">للتأكيد اكتب كلمة «تصفير»<Input value={confirm} onChange={(e) => setConfirm(e.target.value)} /></label>
        </div>
        <DialogFooter>
          <Button variant="destructive" disabled={busy || !from || !to || confirm.trim() !== "تصفير"} onClick={run}>{busy ? "جارٍ التصفير..." : "تأكيد التصفير"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
