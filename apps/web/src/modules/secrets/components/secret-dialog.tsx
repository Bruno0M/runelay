import type { ApiKeyView, SecretView } from "@runelay/shared";
import { Dialog } from "@/components/ui/overlay/dialog";
import { useT } from "@/lib/i18n";
import { SecretForm } from "./secret-form";

interface SecretDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  secret?: SecretView;
  apiKeys: ApiKeyView[];
}

export function SecretDialog({ open, onOpenChange, secret, apiKeys }: SecretDialogProps) {
  const t = useT();

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={secret ? t("secrets.form.editTitle", { name: secret.name }) : t("secrets.form.createTitle")}
      description={secret ? t("secrets.form.editDescription") : t("secrets.form.createDescription")}
    >
      <SecretForm secret={secret} apiKeys={apiKeys} onDone={() => onOpenChange(false)} />
    </Dialog>
  );
}
