import { SquareLock02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { Link } from "@tanstack/react-router";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

interface LicenseUpsellProps {
  className?: string;
}

export function LicenseUpsell({ className }: LicenseUpsellProps) {
  const t = useT();

  return (
    <p className={cn("flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[12px] text-muted-foreground", className)}>
      <HugeiconsIcon icon={SquareLock02Icon} size={13} strokeWidth={1.7} className="shrink-0" aria-hidden />
      {t("teams.upsell.short")}
      <Link
        to="/settings/license"
        className="font-medium text-foreground underline-offset-4 outline-none hover:underline focus-visible:underline"
      >
        {t("teams.upsell.action")}
      </Link>
    </p>
  );
}
