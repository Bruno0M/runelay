import { Logout03Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { useState } from "react";
import { SignOutDialog } from "@/components/layout/sign-out-dialog";
import { Button } from "@/components/ui/action/button";
import { useT } from "@/lib/i18n";
import { meQuery } from "@/modules/auth/api/session.api";
import { LicensePaywall } from "@/modules/settings/components/license-paywall";
import { licenseQuery } from "@/modules/system/api/system.api";

export const Route = createFileRoute("/license")({
  beforeLoad: async ({ context, location }) => {
    const me = await context.queryClient.ensureQueryData(meQuery).catch(() => null);
    if (!me) throw redirect({ to: "/login", search: { redirect: location.href } });
    const license = await context.queryClient.fetchQuery(licenseQuery);
    if (license.licensed) throw redirect({ to: "/settings/license", hash: location.hash });
  },
  component: LicensePage,
});

function LicensePage() {
  const t = useT();
  const { data: license } = useSuspenseQuery(licenseQuery);
  const [signingOut, setSigningOut] = useState(false);
  const key = new URLSearchParams(window.location.hash.slice(1)).get("key") ?? "";
  return (
    <main className="relative flex min-h-dvh items-center justify-center px-4 py-10">
      <Button
        variant="ghost"
        size="sm"
        className="absolute top-4 left-4 mac-window:top-11"
        onClick={() => setSigningOut(true)}
      >
        <HugeiconsIcon icon={Logout03Icon} />
        {t("layout.account.signOut")}
      </Button>
      <LicensePaywall license={license} initialKey={key} />
      <SignOutDialog open={signingOut} onOpenChange={setSigningOut} />
    </main>
  );
}
