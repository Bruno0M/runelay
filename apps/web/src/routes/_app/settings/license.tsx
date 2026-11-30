import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/ui/display/page-header";
import { useT } from "@/lib/i18n";
import { LicenseSection } from "@/modules/settings/components/license-section";

export const Route = createFileRoute("/_app/settings/license")({
  component: LicenseSettingsPage,
});

function LicenseSettingsPage() {
  const t = useT();
  const key = new URLSearchParams(window.location.hash.slice(1)).get("key") ?? "";
  return (
    <section className="flex flex-col gap-5">
      <PageHeader title={t("settings.pages.license.title")} description={t("settings.pages.license.description")} />
      <LicenseSection initialKey={key} />
    </section>
  );
}
