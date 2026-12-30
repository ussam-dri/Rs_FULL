import { createFileRoute, Link } from "@tanstack/react-router";
import { PiArrowLeft, PiShieldCheck } from "react-icons/pi";
import { ClientLayout } from "@/components/ClientLayout";
import { Card } from "@/components/ui";
import { useI18n } from "@/i18n";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/privacy")({
  head: () => pageHead("Politique de confidentialité"),
  component: PrivacyPage,
});

function PrivacyPage() {
  const { t } = useI18n();
  return (
    <ClientLayout>
      <main className="mx-auto max-w-3xl px-5 py-10 md:px-8 md:py-14">
        <Link
          to="/"
          className="mb-6 inline-flex min-h-11 items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <PiArrowLeft className="rtl:rotate-180" />
          {t.common.back}
        </Link>
        <div className="mb-8 flex items-start gap-3">
          <span className="mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-muted text-primary">
            <PiShieldCheck size={24} aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-3xl font-medium">{t.privacy.title}</h1>
            <p className="mt-2 text-xs text-muted-foreground">{t.privacy.updated}</p>
          </div>
        </div>
        <p className="mb-6 text-sm leading-7 text-muted-foreground">{t.privacy.intro}</p>
        <Card className="space-y-6">
          {t.privacy.sections.map((section) => (
            <section key={section.heading}>
              <h2 className="text-base font-semibold text-foreground">{section.heading}</h2>
              <p className="mt-2 text-sm leading-7 text-muted-foreground">{section.body}</p>
            </section>
          ))}
        </Card>
      </main>
    </ClientLayout>
  );
}
