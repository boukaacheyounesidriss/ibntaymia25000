import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Bell } from "lucide-react";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/use-auth";
import { Button } from "@/components/ui/button";

export function HeaderBell() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { data: unread = 0 } = useQuery({
    queryKey: ["sidebar-unread", user?.id],
    enabled: !!user,
    queryFn: async () => {
      if (!user) return 0;
      const { count } = await supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null).eq("recipient_id", user.id);
      return count ?? 0;
    },
  });
  if (!user) return null;
  const label = unread > 0 ? `${t("nav.inbox")} (${unread})` : t("nav.inbox");
  return (
    <Button asChild variant="ghost" size="icon" className="relative rounded-full">
      <Link to="/dashboard/inbox" aria-label={label} title={label}>
        <Bell className="h-4 w-4" />
        {unread > 0 && (
          <span className="absolute -top-0.5 -end-0.5 min-w-4 rounded-full bg-destructive px-1 text-center text-[10px] font-bold leading-4 text-destructive-foreground">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </Link>
    </Button>
  );
}
