import { createFileRoute } from "@tanstack/react-router";
import { PushOptIn } from "@/components/PushOptIn";

export const Route = createFileRoute("/dashboard/push-preferences")({
  head: () => ({ meta: [
    { title: "إشعارات هاتفي — إداروم" },
    { name: "description", content: "تفعيل تنبيهات مؤسسة ابن تيمية على جهازك." },
    { property: "og:title", content: "إشعارات هاتفي — إداروم" },
    { property: "og:description", content: "إعداد استقبال إشعارات المؤسسة." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: () => <PushOptIn alwaysVisible />,
});