import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

/** Reports this account's last-seen time and current page so the owner can see who is active. */
export function usePresenceHeartbeat(userId: string | undefined, path: string) {
  useEffect(() => {
    if (!userId || typeof window === "undefined") return;
    const beat = () => {
      if (!navigator.onLine) return;
      void supabase.from("user_presence").upsert({
        user_id: userId,
        last_seen: new Date().toISOString(),
        current_path: path,
        user_agent: navigator.userAgent.slice(0, 200),
      });
    };
    beat();
    const id = window.setInterval(beat, 60_000);
    return () => window.clearInterval(id);
  }, [userId, path]);
}
