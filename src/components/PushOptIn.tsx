import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { Bell, BellOff, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { registerPushToken } from "@/lib/push.functions";
import { useAuth } from "@/lib/use-auth";

export function PushOptIn({ alwaysVisible = false }: { alwaysVisible?: boolean }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const save = useServerFn(registerPushToken);
  const [hidden, setHidden] = useState(false);
  const [status, setStatus] = useState("");
  const mutation = useMutation({
    mutationFn: async () => {
      const { enablePush } = await import("@/lib/push-client");
      const result = await enablePush();
      if (result.status === "registered") {
        await save({ data: { token: result.token, userAgent: navigator.userAgent.slice(0, 300) } });
        if (user) localStorage.setItem(`push-active:${user.id}`, "yes");
        setStatus("enabled");
      } else {
        setStatus(({ "open-in-new-tab": "new_tab", "not-configured": "not_configured", "ios-install": "ios_install", denied: "denied", unsupported: "unsupported" })[result.status]);
      }
    },
    onError: () => setStatus("failed"),
  });
  useEffect(() => {
    setHidden(sessionStorage.getItem("push-dismissed") === "yes");
  }, []);
  useEffect(() => {
    if (!user || alwaysVisible) return;
    let disposed = false;
    let unsubscribe = () => {};
    void import("@/lib/push-client").then(m => m.listenToForegroundPush(payload => {
      if (!disposed) toast(payload.notification?.title ?? "", { description: payload.notification?.body });
    })).then(off => { if (disposed) off(); else unsubscribe = off; }).catch(() => {});
    return () => { disposed = true; unsubscribe(); };
  }, [user?.id, alwaysVisible]);
  const disable = useMutation({ mutationFn: async () => {
    if (!user) return;
    const m = await import("@/lib/push-client");
    await m.disablePush(user.id);
    setStatus("disabled");
  }, onError: () => setStatus("failed") });
  if (!user || (hidden && !alwaysVisible)) return null;
  return (
    <section className="mb-5 border-b border-border pb-4" aria-label={t("push.enable_title")}>
      <div className="flex flex-wrap items-center gap-3">
        <Bell className="h-5 w-5 shrink-0 text-primary" />
        <div className="min-w-0 flex-1 basis-48">
          <h2 className="font-semibold">{t("push.enable_title")}</h2>
          <p className="text-sm text-muted-foreground">{t("push.enable_desc")}</p>
        </div>
        <Button disabled={mutation.isPending || disable.isPending} onClick={() => mutation.mutate()}>
          {mutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Bell className="h-4 w-4" />}
          {t("push.enable")}
        </Button>
        {alwaysVisible && <Button variant="outline" disabled={disable.isPending || mutation.isPending} onClick={() => disable.mutate()}><BellOff className="h-4 w-4" />{t("push.disable")}</Button>}
        {!alwaysVisible && <Button variant="ghost" onClick={() => { sessionStorage.setItem("push-dismissed", "yes"); setHidden(true); }}>{t("push.later")}</Button>}
      </div>
      {status && <p role="status" className="mt-3 text-sm">{t(`push.${status}`)}</p>}
    </section>
  );
}