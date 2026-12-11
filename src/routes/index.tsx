import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useTranslation } from "react-i18next";
import {
  ScanLine,
  Users,
  Bell,
  ShieldCheck,
  Database,
  Library,
  Plane,
  ClipboardList,
  BarChart3,
  Award,
  MessageSquare,
  WifiOff,
  GraduationCap,
  Sparkles,
  TrendingUp,
  Clock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { PublicHeader } from "@/components/PublicHeader";
import { Card, CardContent } from "@/components/ui/card";
import { DesktopDownloads } from "@/components/DesktopDownloads";
import { BrandWordmark } from "@/components/BrandWordmark";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "ثانوية تقي الدين ابن تيمية — قسنطينة" },
      {
        name: "description",
        content:
          "الموقع الرقمي لثانوية تقي الدين ابن تيمية بقسنطينة، فضاء التلاميذ والأساتذة والأولياء والإدارة بواسطة إداروم.",
      },
      { property: "og:title", content: "ثانوية تقي الدين ابن تيمية — قسنطينة" },
      {
        property: "og:description",
        content: "فضاء ثانوية تقي الدين ابن تيمية لمتابعة الحياة المدرسية والتواصل بين التلاميذ والأساتذة والأولياء والإدارة.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

const featureKeys = [
  { key: "gate", icon: ScanLine },
  { key: "attendance", icon: Users },
  { key: "notifications", icon: Bell },
  { key: "admin", icon: ShieldCheck },
  { key: "data", icon: Database },
  { key: "library", icon: Library },
  { key: "trips", icon: Plane },
  { key: "exams", icon: ClipboardList },
  { key: "guidance", icon: BarChart3 },
  { key: "behavior", icon: Award },
  { key: "comms", icon: MessageSquare },
  { key: "offline", icon: WifiOff },
] as const;

function Index() {
  const navigate = useNavigate();
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/dashboard", replace: true });
    });
  }, [navigate]);
  const { t } = useTranslation();

  return (
    <div className="relative min-h-screen overflow-hidden bg-background">
      <PublicHeader />

      <main>
        {/* Hero section */}
        <section className="relative overflow-hidden">
          <div className="container relative mx-auto px-4 py-10 sm:py-16">
            <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-16">
              {/* Left content */}
              <div className="animate-reveal lg:col-span-5">
                <p className="mb-5 text-sm font-semibold text-accent">{t("school.location")}</p>

                <div className="space-y-6">
                  <div className="inline-flex items-center gap-2 rounded-full border border-accent/30 bg-card/60 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.15em] text-accent backdrop-blur sm:px-4 sm:text-xs sm:tracking-[0.18em]">
                    <Sparkles className="h-3.5 w-3.5" />
                    {t("school.brand")}
                  </div>

                  <h1 className="text-balance text-3xl font-bold leading-tight text-foreground sm:text-4xl md:text-5xl">
                    {t("school.name")}
                  </h1>

                  <p className="max-w-md text-lg leading-relaxed text-muted-foreground">
                    {t("school.intro")}
                  </p>
                </div>

                <div className="mt-8 flex flex-wrap items-center gap-4 sm:mt-10">
                  <Button
                    size="lg"
                    asChild
                    className="bg-primary px-8 py-6 text-base font-semibold text-primary-foreground shadow-2xl shadow-primary/20 hover:scale-[1.02] hover:bg-primary/90 active:scale-[0.98]"
                  >
                    <Link to="/login">{t("school.login")}</Link>
                  </Button>
                  <Button
                    size="lg"
                    variant="outline"
                    asChild
                    className="border border-border bg-card/60 px-8 py-6 text-base font-semibold text-foreground backdrop-blur hover:bg-card/90"
                  >
                    <Link to="/about">{t("school.about")}</Link>
                  </Button>
                </div>

                <div className="mt-8"><BrandWordmark /></div>
              </div>
              </div>

              <div className="space-y-6 lg:col-span-7">
                <h2 className="text-2xl font-semibold">{t("school.welcome")}</h2>
                <div className="divide-y divide-border border-y border-border">
                  {["students", "teachers", "parents", "management"].map(key => <div key={key} className="py-5"><h3 className="text-lg font-semibold">{t(`school.${key}`)}</h3><p className="mt-1 text-muted-foreground">{t(`school.${key}Text`)}</p></div>)}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features grid */}
        <section className="container relative mx-auto px-4 py-16 sm:py-24">
          <div className="mb-10 text-center sm:mb-14">
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.25em] text-accent">
              {t("school.location")}
            </p>
            <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl md:text-5xl">
              {t("school.services")}
            </h2>
            <p className="mt-3 text-sm text-muted-foreground sm:text-base">
              {t("school.servicesText")}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {featureKeys.map(({ key, icon: Icon }) => (
              <Card
                key={key}
                className="group contour border-border bg-card/70 backdrop-blur-sm transition-all duration-300 hover:-translate-y-1 hover:bg-card hover:shadow-soft"
              >
                <CardContent className="p-6">
                  <div className="mb-4 grid h-12 w-12 place-items-center rounded-2xl border border-accent/30 bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mb-1 text-lg font-semibold tracking-tight text-foreground">
                    {t(`features.${key}.title`)}
                  </h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {t(`features.${key}.desc`)}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        <DesktopDownloads />
      </main>

      {/* Footer */}
      <footer className="border-t border-border bg-card/40">
        <div className="container mx-auto flex flex-col items-center justify-between gap-3 px-4 py-8 text-sm text-muted-foreground sm:flex-row">
          <div className="flex items-center gap-2">
            <GraduationCap className="h-4 w-4 text-accent" />
            <span className="font-semibold">{t("school.name")}</span>
            <span>·</span>
            <span>© {new Date().getFullYear()}</span>
          </div>
          <nav className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <Link to="/about" className="hover:text-foreground">
              {t("nav.about")}
            </Link>
            <Link to="/support" className="hover:text-foreground">الدعم</Link>
            <Link to="/help" className="hover:text-foreground">الأسئلة الشائعة</Link>
            <Link to="/trust" className="hover:text-foreground">
              الثقة والأمان
            </Link>
            <Link to="/privacy" className="hover:text-foreground">
              {t("nav.privacy")}
            </Link>
            <Link to="/terms" className="hover:text-foreground">
              {t("nav.terms")}
            </Link>
          </nav>
          <div>{t("footer.rights")}</div>
        </div>
      </footer>
    </div>
  );
}
