import { SquareLock02Icon } from "@hugeicons/core-free-icons";
import { Link } from "@tanstack/react-router";
import { buttonVariants } from "@/components/ui/action/button";
import { EmptyState } from "@/components/ui/display/empty-state";
import { useT } from "@/lib/i18n";

export function TeamUpsell() {
  const t = useT();

  return (
    <EmptyState
      icon={SquareLock02Icon}
      title={t("teams.upsell.title")}
      description={t("teams.upsell.description")}
      action={
        <Link to="/settings/license" className={buttonVariants({ size: "sm" })}>
          {t("teams.upsell.action")}
        </Link>
      }
    />
  );
}
