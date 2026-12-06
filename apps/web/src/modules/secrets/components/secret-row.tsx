import { Delete02Icon, PencilEdit02Icon } from "@hugeicons/core-free-icons";
import type { ApiKeyView, SecretView } from "@runelay/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { IconAction } from "@/components/ui/action/icon-action";
import { ConfirmPopover } from "@/components/ui/overlay/confirm-popover";
import { formatDate } from "@/lib/format";
import { translate, translateError, useT } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import { deleteSecret, secretsQuery } from "@/modules/secrets/api/secrets.api";
import { SecretDialog } from "./secret-dialog";

interface SecretRowProps {
  secret: SecretView;
  apiKeys: ApiKeyView[];
}

export function SecretRow({ secret, apiKeys }: SecretRowProps) {
  const t = useT();
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState(false);
  const [editing, setEditing] = useState(false);
  const readers = secret.apiKeyIds.length;

  const remove = useMutation({
    mutationFn: () => deleteSecret(secret.id),
    onMutate: () => {
      const previous = queryClient.getQueryData(secretsQuery.queryKey);
      queryClient.setQueryData(secretsQuery.queryKey, (secrets = []) => secrets.filter(({ id }) => id !== secret.id));
      return previous;
    },
    onSuccess: () => toast(translate("secrets.deleted", { name: secret.name })),
    onError: (error, _input, previous) => {
      queryClient.setQueryData(secretsQuery.queryKey, previous);
      toast(translateError(error), "error");
    },
  });

  return (
    <div className="flex items-center gap-3 rounded-xl bg-card p-4 shadow-xs">
      <div className="flex min-w-0 flex-1 flex-col">
        <code className="truncate font-mono text-sm font-semibold">{secret.name}</code>
        <span className="truncate text-xs text-muted-foreground">
          {readers === 0 ? t("secrets.keys.none") : t.plural("secrets.keys", readers)} ·{" "}
          {t("secrets.meta", { updated: formatDate(secret.updatedAt) })}
        </span>
      </div>
      <IconAction icon={PencilEdit02Icon} label={t("secrets.edit")} onClick={() => setEditing(true)} />
      <ConfirmPopover
        open={confirming}
        onOpenChange={setConfirming}
        trigger={<IconAction icon={Delete02Icon} label={t("secrets.delete")} tone="destructive" />}
        title={t("secrets.deleteTitle", { name: secret.name })}
        description={t("secrets.deleteDescription")}
        confirmLabel={t("secrets.delete")}
        onConfirm={() => remove.mutate()}
      />
      <SecretDialog open={editing} onOpenChange={setEditing} secret={secret} apiKeys={apiKeys} />
    </div>
  );
}
