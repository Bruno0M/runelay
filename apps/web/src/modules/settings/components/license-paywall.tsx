import { ArrowUpRight01Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  LICENSE_BUY_URL,
  LICENSE_PRICE_BRL,
  LICENSE_UPGRADE_DEADLINE,
  LICENSE_UPGRADE_PRICE_BRL,
  LICENSE_UPGRADE_URL,
  type LicenseView,
} from "@runelay/shared";
import { useNavigate } from "@tanstack/react-router";
import { motion } from "motion/react";
import { type FormEvent, useState } from "react";
import { LogoMark } from "@/components/brand/logo-mark";
import { Button, buttonVariants } from "@/components/ui/action/button";
import { UI_SPRING } from "@/components/ui/display/spring";
import { Field } from "@/components/ui/form/field";
import { Textarea } from "@/components/ui/form/textarea";
import { formatBrl, formatNumericDay } from "@/lib/format";
import { translateError, useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { useActivateLicense } from "@/modules/settings/hooks/use-activate-license";

const FEATURES = ["agents", "connectors", "memory", "imports", "users", "updates"] as const;

interface LicensePaywallProps {
  license: LicenseView;
  initialKey?: string;
}

export function LicensePaywall({ license, initialKey = "" }: LicensePaywallProps) {
  const t = useT();
  const navigate = useNavigate();
  const activate = useActivateLicense();
  const [key, setKey] = useState(initialKey);
  const trimmed = key.trim();
  const error = activate.error ? translateError(activate.error) : undefined;
  const { upgradeEligible, canActivate } = license;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!trimmed) return;
    activate.mutate(trimmed, { onSuccess: () => navigate({ to: "/" }) });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={UI_SPRING}
      className="flex w-full max-w-md flex-col gap-6"
    >
      <div className="flex flex-col items-center gap-4 text-center">
        <span className="flex size-14 items-center justify-center rounded-xl bg-app-icon shadow-lg">
          <LogoMark className="size-8" entrance />
        </span>
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-[-0.02em]">{t("settings.paywall.title")}</h1>
          <p className="text-[13px] text-pretty text-muted-foreground">{t("settings.paywall.description")}</p>
        </div>
      </div>

      <div className="flex flex-col gap-5 rounded-xl bg-card p-5 shadow-xs">
        <div className="flex flex-col gap-1">
          <div className="flex items-baseline gap-2">
            <span className="text-4xl font-semibold tracking-[-0.03em] tabular-nums">
              {formatBrl(upgradeEligible ? LICENSE_UPGRADE_PRICE_BRL : LICENSE_PRICE_BRL)}
            </span>
            {upgradeEligible && (
              <s className="text-[15px] text-muted-foreground tabular-nums">{formatBrl(LICENSE_PRICE_BRL)}</s>
            )}
          </div>
          {upgradeEligible && (
            <p className="text-[13px] font-medium text-pretty">
              {t("settings.paywall.upgradeNote", { date: formatNumericDay(LICENSE_UPGRADE_DEADLINE) })}
            </p>
          )}
          <p className="text-[12px] text-pretty text-muted-foreground">{t("settings.paywall.payment")}</p>
        </div>

        <ul className="flex flex-col gap-2.5">
          {FEATURES.map((feature) => (
            <li key={feature} className="flex gap-2.5 text-[13px] text-pretty">
              <HugeiconsIcon icon={Tick02Icon} size={16} strokeWidth={2} className="mt-px shrink-0 text-success" />
              {t(`settings.paywall.features.${feature}`)}
            </li>
          ))}
        </ul>

        <a
          href={upgradeEligible ? LICENSE_UPGRADE_URL : LICENSE_BUY_URL}
          target="_blank"
          rel="noreferrer"
          className={cn(buttonVariants({ size: "lg" }), "w-full")}
        >
          {t("settings.paywall.buy")}
          <HugeiconsIcon icon={ArrowUpRight01Icon} size={15} strokeWidth={2} />
        </a>
      </div>

      {canActivate ? (
        <form onSubmit={submit} className="flex flex-col gap-3 px-1">
          <Field label={t("settings.paywall.haveKey")} error={error}>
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
          <Button type="submit" variant="glass" loading={activate.isPending} disabled={!trimmed} className="self-end">
            {t("settings.license.activate")}
          </Button>
        </form>
      ) : (
        <div className="flex flex-col gap-1 px-1 text-center">
          <p className="text-[13px] font-medium">{t("settings.paywall.haveKey")}</p>
          <p className="text-[13px] text-pretty text-muted-foreground">{t("settings.paywall.adminOnly")}</p>
        </div>
      )}
    </motion.div>
  );
}
