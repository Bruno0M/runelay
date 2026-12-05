import { SquareLock02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useT } from "@/lib/i18n";

export function PrivateBadge() {
  const t = useT();

  return (
    <span
      title={t("teams.visibility.privateHint")}
      className="flex shrink-0 items-center gap-1 rounded-full bg-foreground/[0.06] px-2 py-0.5 text-[11px] font-medium text-muted-foreground"
    >
      <HugeiconsIcon icon={SquareLock02Icon} size={11} strokeWidth={1.8} aria-hidden />
      {t("teams.visibility.privateBadge")}
    </span>
  );
}
