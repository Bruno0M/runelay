import { Add01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/action/button";
import { ListSkeleton } from "@/components/ui/display/list-skeleton";
import { RouteError } from "@/components/ui/display/route-error";
import { useT } from "@/lib/i18n";
import { ownApiKeysQuery } from "@/modules/api-keys/api/api-keys.api";
import { secretsQuery } from "@/modules/secrets/api/secrets.api";
import { SecretDialog } from "@/modules/secrets/components/secret-dialog";
import { SecretList } from "@/modules/secrets/components/secret-list";

export const Route = createFileRoute("/_app/secrets")({
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(secretsQuery),
      context.queryClient.ensureQueryData(ownApiKeysQuery()),
    ]),
  pendingComponent: ListSkeleton,
  errorComponent: RouteError,
  component: SecretsPage,
});

function SecretsPage() {
  const t = useT();
  const { data: secrets } = useSuspenseQuery(secretsQuery);
  const { data: apiKeys } = useSuspenseQuery(ownApiKeysQuery());
  const [creating, setCreating] = useState(false);

  return (
    <section className="flex flex-col gap-5">
      <header className="flex items-start gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h1 className="text-lg font-semibold">{t("secrets.title")}</h1>
          <p className="text-[13px] text-muted-foreground">{t("secrets.description")}</p>
        </div>
        <Button size="sm" onClick={() => setCreating(true)}>
          <HugeiconsIcon icon={Add01Icon} strokeWidth={1.8} />
          {t("secrets.newSecret")}
        </Button>
      </header>
      <SecretList secrets={secrets} apiKeys={apiKeys} />
      <SecretDialog open={creating} onOpenChange={setCreating} apiKeys={apiKeys} />
    </section>
  );
}
