import { LICENSE_PAGE_PATH } from "@runelay/shared";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/app-shell";
import { meQuery } from "@/modules/auth/api/session.api";
import { licenseQuery } from "@/modules/system/api/system.api";

export const Route = createFileRoute("/_app")({
  beforeLoad: async ({ context, location }) => {
    const [me, license] = await Promise.all([
      context.queryClient.ensureQueryData(meQuery).catch(() => null),
      context.queryClient.ensureQueryData(licenseQuery).catch(() => null),
    ]);
    if (!me) throw redirect({ to: "/login", search: { redirect: location.href } });
    if (license?.licensed === false && !location.pathname.startsWith("/settings"))
      throw redirect({ to: LICENSE_PAGE_PATH });
  },
  component: AppShell,
});
