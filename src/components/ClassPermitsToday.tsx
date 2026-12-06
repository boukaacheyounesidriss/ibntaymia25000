import { useQuery } from "@tanstack/react-query";
import { Ticket } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { DigitalPermit } from "@/components/DigitalPermit";
import { Button } from "@/components/ui/button";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/lib/use-auth";
import { useDigitalPermitUpdates } from "@/lib/use-digital-permit-updates";

/** Today's entry permits for a class, so the teacher or class rep can admit a student who has no phone. */
export function ClassPermitsToday({ classId, className }: { classId: string; className?: string | null }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  useDigitalPermitUpdates(user?.id, ["class-permits-today", classId, user?.id]);
  const { data = [], isError, refetch } = useQuery({
    queryKey: ["class-permits-today", classId, user?.id],
    enabled: !!user,
    meta: { persist: false },
    refetchInterval: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("class_today_permits", { _class: classId });
      if (error) throw error;
      return data ?? [];
    },
  });
  if (isError) return <div className="text-sm text-destructive">{t("digital.load_failed")} <Button variant="outline" onClick={() => void refetch()}>{t("digital.retry")}</Button></div>;
  if (!data.length) return null;
  return (
    <details className="space-y-2 border-y py-3 text-sm" open>
      <summary className="flex cursor-pointer items-center gap-2 font-semibold"><Ticket className="h-4 w-4 text-primary" /> {t("digital.class_permits", { count: data.length })}</summary>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {data.map((p) => <DigitalPermit key={p.id} p={{ ...p, class_name: className ?? null }} />)}
      </div>
    </details>
  );
}
