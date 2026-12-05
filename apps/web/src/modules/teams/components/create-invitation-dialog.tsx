import { createInvitationSchema, DEFAULT_ROLE, INVITATION_LABEL_MAX } from "@runelay/shared";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/action/button";
import { CommandBlock } from "@/components/ui/display/command-block";
import { Field } from "@/components/ui/form/field";
import { Input } from "@/components/ui/form/input";
import { Select } from "@/components/ui/form/select";
import { Dialog } from "@/components/ui/overlay/dialog";
import { useT } from "@/lib/i18n";
import { useCreateInvitation } from "@/modules/teams/hooks/use-invitation-actions";
import { useRoleOptions } from "@/modules/teams/hooks/use-role-options";

interface CreateInvitationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CreateInvitationDialog({ open, onOpenChange }: CreateInvitationDialogProps) {
  const t = useT();
  const options = useRoleOptions();
  const [role, setRole] = useState<string>(DEFAULT_ROLE);
  const [label, setLabel] = useState("");
  const [link, setLink] = useState<string | null>(null);
  const create = useCreateInvitation(setLink);

  const close = (next: boolean) => {
    onOpenChange(next);
    if (next) return;
    setRole(DEFAULT_ROLE);
    setLabel("");
    setLink(null);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const value = label.trim();
    const email = createInvitationSchema.shape.email.safeParse(value).data;
    create.mutate({ role, label: value || undefined, email });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={close}
      title={link ? t("teams.invitations.createdTitle") : t("teams.invitations.createTitle")}
      description={link ? t("teams.invitations.createdDescription") : t("teams.invitations.createDescription")}
    >
      {link ? (
        <CommandBlock value={link} label={t("teams.invitations.copy")} />
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-4">
          <Field label={t("teams.invitations.label")}>
            <Input
              value={label}
              onChange={(event) => setLabel(event.target.value)}
              placeholder={t("teams.invitations.labelPlaceholder")}
              maxLength={INVITATION_LABEL_MAX}
              autoComplete="off"
              autoFocus
            />
          </Field>
          <div className="flex flex-col gap-1.5">
            <span className="text-[13px] font-medium">{t("teams.invitations.role")}</span>
            <Select label={t("teams.invitations.role")} value={role} onChange={setRole} options={options} />
          </div>
          <div className="flex justify-end">
            <Button type="submit" loading={create.isPending}>
              {t("teams.invitations.submit")}
            </Button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
