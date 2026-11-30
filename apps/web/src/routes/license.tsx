import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { meQuery } from "@/modules/auth/api/session.api";
import { LicensePaywall } from "@/modules/settings/components/license-paywall";
import { licenseQuery } from "@/modules/system/api/system.api";

export const Route = createFileRoute("/license")({
  beforeLoad: async ({ context, location }) => {
    const me = await context.queryClient.ensureQueryData(meQuery).catch(() => null);
    if (!me) throw redirect({ to: "/login", search: { redirect: location.href } });
    const license = await context.queryClient.ensureQueryData(licenseQuery);
    if (license.licensed) throw redirect({ to: "/settings/license", hash: location.hash });
  },
  component: LicensePage,
});

function LicensePage() {
  const { data: license } = useSuspenseQuery(licenseQuery);
  const key = new URLSearchParams(window.location.hash.slice(1)).get("key") ?? "";
  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-10">
      <LicensePaywall license={license} initialKey={key} />
    </main>
  );
}
