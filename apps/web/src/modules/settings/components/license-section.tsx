import { LicenseIcon } from "@hugeicons/core-free-icons";
import { LICENSE_PAGE_PATH } from "@runelay/shared";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { type FormEvent, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/action/button";
import { Skeleton } from "@/components/ui/display/skeleton";
import { Field } from "@/components/ui/form/field";
import { Textarea } from "@/components/ui/form/textarea";
import { formatDate } from "@/lib/format";
import { translateError, useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { useActivateLicense } from "@/modules/settings/hooks/use-activate-license";
import { licenseQuery } from "@/modules/system/api/system.api";
import { SettingsRow } from "./settings-row";
import { SettingsSection } from "./settings-section";

interface LicenseSectionProps {
  initialKey?: string;
}

export function LicenseSection({ initialKey = "" }: LicenseSectionProps) {
  const t = useT();
  const { data: license } = useQuery(licenseQuery);
  const activate = useActivateLicense();
  const [key, setKey] = useState(initialKey);
  const trimmed = key.trim();
  const error = activate.error ? translateError(activate.error) : undefined;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!trimmed) return;
    activate.mutate(trimmed, { onSuccess: () => setKey("") });
  };

  return (
    <SettingsSection icon={LicenseIcon} title={t("settings.license.title")}>
      <SettingsRow
        label={t("settings.license.status")}
        description={
          license?.licensed
            ? license.email
              ? t("settings.license.licensedTo", { email: license.email })
              : t("settings.license.licensedInstance")
            : t("settings.license.unlicensedDescription")
        }
      >
        {license ? (
          <span
            className={cn(
              "rounded-full px-2 py-0.5 text-[11px] font-medium",
              license.licensed ? "bg-success/12 text-success" : "bg-foreground/5 text-muted-foreground",
            )}
          >
            {license.licensed ? t("settings.license.active") : t("settings.license.inactive")}
          </span>
        ) : (
          <Skeleton className="h-4 w-20" />
        )}
      </SettingsRow>
      {license?.licensed && (
        <SettingsRow
          label={t("settings.license.issued")}
          description={license.source === "env" ? t("settings.license.fromEnv") : undefined}
        >
          <span className="text-[13px] text-muted-foreground tabular-nums">{formatDate(license.issued)}</span>
        </SettingsRow>
      )}
      {license && !license.licensed && (
        <Link to={LICENSE_PAGE_PATH} className={cn(buttonVariants(), "self-end")}>
          {t("settings.license.unlock")}
        </Link>
      )}
      {license?.licensed && license.canActivate && initialKey && (
        <form onSubmit={submit} className="flex flex-col gap-3">
          <Field label={t("settings.license.keyLabel")} error={error}>
            <Textarea
              value={key}
              onChange={(event) => setKey(event.target.value)}
              placeholder="RUNELAY-…"
              spellCheck={false}
              autoComplete="off"
              className="min-h-20 font-mono text-[12px] break-all md:text-[12px]"
              aria-invalid={Boolean(error) || undefined}
            />
          </Field>
          <Button type="submit" loading={activate.isPending} disabled={!trimmed} className="self-end">
            {t("settings.license.activate")}
          </Button>
        </form>
      )}
    </SettingsSection>
  );
}
