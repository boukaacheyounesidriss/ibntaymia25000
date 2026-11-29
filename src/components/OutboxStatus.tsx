import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/lib/use-auth";
import { Button } from "@/components/ui/button";
import { CloudUpload, AlertTriangle, X } from "lucide-react";
import { flushAttendanceOutbox, onOutboxChange, readOutbox, removeQueued, type QueuedAttendance } from "@/lib/attendance-outbox";

/** Floating notice of attendance saved on this device and not yet delivered. */
export function OutboxStatus() {
  const { user } = useAuth();
  const { t } = useTranslation();
  const [items, setItems] = useState<QueuedAttendance[]>([]);
  const [open, setOpen] = useState(false);
  useEffect(() => { const r = () => setItems(readOutbox().filter((item) => item.user_id === user?.id)); r(); return onOutboxChange(r); }, [user?.id]);
  if (!items.length) return null;
  const failed = items.filter((i) => i.error).length;
  return (
    <div className="fixed inset-x-2 bottom-20 z-50 max-h-[50vh] overflow-y-auto mx-auto max-w-md rounded-lg border border-border bg-card p-3 text-sm shadow-lg" dir="rtl">
      <Button variant="ghost" className="h-auto w-full whitespace-normal justify-start gap-2 px-0 text-start" onClick={() => setOpen((o) => !o)}>
        {failed ? <AlertTriangle className="h-4 w-4 text-destructive" /> : <CloudUpload className="h-4 w-4 text-primary" />}
        <span className="flex-1">{t("outbox.pending", { count: items.length })}</span>
      </Button>
      {open && (
        <ul className="mt-2 space-y-2">
          {items.map((i) => (
            <li key={i.id} className="flex items-start gap-2 rounded-lg bg-muted p-2">
              <div className="flex-1">
                <p className="font-medium">{i.label}</p>
                {i.error && <p className="text-xs text-destructive">{i.error}</p>}
              </div>
              {i.error && <Button variant="ghost" size="icon" aria-label={t("outbox.remove")} onClick={() => confirm(t("outbox.removeConfirm")) && removeQueued(i.id)}><X className="h-4 w-4" /></Button>}
            </li>
          ))}
          <li><Button size="sm" variant="link" className="text-xs" onClick={() => void flushAttendanceOutbox()}>{t("outbox.send")}</Button></li>
        </ul>
      )}
    </div>
  );
}
