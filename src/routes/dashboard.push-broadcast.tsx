import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, Send, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { sendPushBroadcast } from "@/lib/push.functions";
import { ROLE_OPTIONS, type Audience } from "@/lib/push-audience";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const Route = createFileRoute("/dashboard/push-broadcast")({
  head: () => ({ meta: [
    { title: "بث إشعارات الهاتف — إداروم" },
    { name: "description", content: "إرسال تنبيهات المؤسسة لجميع الحسابات أو لفئات وأقسام محددة." },
    { property: "og:title", content: "بث إشعارات الهاتف — إداروم" },
    { property: "og:description", content: "تنبيهات الهاتف للأساتذة والتلاميذ والأولياء والإدارة." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: BroadcastPage,
});

function BroadcastPage() {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const send = useServerFn(sendPushBroadcast);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [path, setPath] = useState("/dashboard/inbox");
  const [kind, setKind] = useState<Audience["kind"]>("all");
  const [roles, setRoles] = useState<Array<(typeof ROLE_OPTIONS)[number]>>([]);
  const [classes, setClasses] = useState<string[]>([]);
  const [include, setInclude] = useState<Array<"students" | "parents" | "teachers">>(["students", "parents", "teachers"]);
  const [result, setResult] = useState<{ recipients: number; devices: number; delivered: number; failed: number } | null>(null);
  const choices = useQuery({ queryKey: ["push-class-choices"], queryFn: async () => {
    const { data, error } = await supabase.from("classes").select("id,name").order("name");
    if (error) throw error; return data ?? [];
  } });
  const history = useQuery({ queryKey: ["push-broadcasts"], meta: { persist: false }, queryFn: async () => {
    const { data, error } = await supabase.from("push_broadcasts").select("id,title,body,created_at,devices,delivered,failed").order("created_at", { ascending: false }).limit(30);
    if (error) throw error; return data ?? [];
  } });
  const mutation = useMutation({ mutationFn: async () => {
    const audience: Audience = kind === "all" ? { kind } : kind === "roles" ? { kind, roles } : { kind, classIds: classes, include };
    return send({ data: { title, body, path, audience } });
  }, onSuccess: (r) => { setResult(r); void qc.invalidateQueries({ queryKey: ["push-broadcasts"] }); }, onError: () => toast.error(t("push.send_failed")) });
  const valid = title.trim() && body.trim() && (kind === "all" || (kind === "roles" ? roles.length > 0 : classes.length > 0 && include.length > 0));
  const toggle = <T,>(items: T[], item: T) => items.includes(item) ? items.filter(x => x !== item) : [...items, item];
  return <div className="mx-auto max-w-4xl space-y-6">
    <header><h1 className="flex items-center gap-2 text-2xl font-bold"><Bell className="h-6 w-6 text-primary" />{t("push.page_title")}</h1><p className="mt-2 text-muted-foreground">{t("push.page_desc")}</p></header>
    <form className="space-y-5" onSubmit={e => { e.preventDefault(); if (valid) mutation.mutate(); }}>
      <div><label htmlFor="push-title" className="mb-2 block font-medium">{t("push.title")}</label><Input id="push-title" value={title} onChange={e => setTitle(e.target.value)} maxLength={80} required /></div>
      <div><label htmlFor="push-body" className="mb-2 block font-medium">{t("push.body")}</label><Textarea id="push-body" value={body} onChange={e => setBody(e.target.value)} maxLength={500} rows={4} required /></div>
      <div><label className="mb-2 block font-medium">{t("push.audience")}</label><Select value={kind} onValueChange={v => { if (v === "all" || v === "roles" || v === "classes") setKind(v); }}><SelectTrigger aria-label={t("push.audience")}><SelectValue /></SelectTrigger><SelectContent>{(["all", "roles", "classes"] as const).map(k => <SelectItem key={k} value={k}>{t(`push.aud_${k}`)}</SelectItem>)}</SelectContent></Select></div>
      {kind === "roles" && <div className="grid gap-3 sm:grid-cols-3">{ROLE_OPTIONS.map(r => <label key={r} className="flex items-center gap-2 text-sm"><Checkbox checked={roles.includes(r)} onCheckedChange={() => setRoles(toggle(roles, r))} />{t(`push.role_${r}`)}</label>)}</div>}
      {kind === "classes" && <><div className="grid max-h-64 gap-3 overflow-auto sm:grid-cols-3">{choices.data?.map(c => <label key={c.id} className="flex items-center gap-2 text-sm"><Checkbox checked={classes.includes(c.id)} onCheckedChange={() => setClasses(toggle(classes, c.id))} />{c.name}</label>)}</div><fieldset><legend className="mb-3 font-medium">{t("push.include")}</legend><div className="flex flex-wrap gap-4">{(["students", "parents", "teachers"] as const).map(g => <label key={g} className="flex items-center gap-2"><Checkbox checked={include.includes(g)} onCheckedChange={() => setInclude(toggle(include, g))} />{t(`push.${g}`)}</label>)}</div></fieldset></>}
      <div><label className="mb-2 block font-medium">{t("push.link")}</label><Select value={path} onValueChange={setPath}><SelectTrigger aria-label={t("push.link")}><SelectValue /></SelectTrigger><SelectContent><SelectItem value="/dashboard">{t("nav.dashboard")}</SelectItem><SelectItem value="/dashboard/inbox">{t("nav.inbox")}</SelectItem><SelectItem value="/dashboard/calendar">{t("nav.calendar")}</SelectItem></SelectContent></Select></div>
      <Button type="submit" disabled={!valid || mutation.isPending}>{mutation.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}{t(mutation.isPending ? "push.sending" : "push.send")}</Button>
      {result && <div role="status" className="border-s-2 border-primary ps-4"><p>{t(result.devices ? "push.sent" : "push.no_devices", result)}</p>{result.failed > 0 && <p className="text-destructive">{t("push.failure_count", { n: result.failed })}</p>}</div>}
    </form>
    <section className="border-t border-border pt-5"><h2 className="mb-4 text-lg font-semibold">{t("push.history")}</h2>{history.isError && <p className="text-destructive">{t("push.failed")}</p>}{history.data?.length === 0 && <p className="text-muted-foreground">{t("push.empty")}</p>}<div className="divide-y divide-border">{history.data?.map(n => <article key={n.id} className="py-4"><div className="flex flex-wrap justify-between gap-2"><h3 className="font-medium">{n.title}</h3><time className="text-xs text-muted-foreground">{new Date(n.created_at).toLocaleString(i18n.language)}</time></div><p className="mt-2 whitespace-pre-wrap break-words text-sm">{n.body}</p><p className="mt-2 text-xs text-muted-foreground">{t("push.devices_stat", { n: n.devices })} · {n.delivered}/{n.devices}</p></article>)}</div></section>
  </div>;
}