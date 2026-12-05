import type { Visibility } from "@runelay/shared";
import { useT } from "@/lib/i18n";
import { type PrivatizeArea, useCanPrivatize } from "@/modules/teams/hooks/use-can-privatize";
import { VisibilityControl } from "./visibility-control";

interface VisibilityRowProps {
  area: PrivatizeArea;
  value: Visibility;
  onChange: (value: Visibility) => void;
  inline?: boolean;
}

export function VisibilityRow({ area, value, onChange, inline = false }: VisibilityRowProps) {
  const t = useT();
  const canPrivatize = useCanPrivatize(area);
  const locked = value === "shared" && !canPrivatize;

  const hint = t(locked ? "teams.visibility.lockedHint" : "teams.visibility.description");
  const control = locked ? (
    <span className="rounded-full bg-foreground/[0.06] px-2.5 py-1 text-[12px] font-medium text-muted-foreground">
      {t("teams.visibility.shared")}
    </span>
  ) : (
    <VisibilityControl value={value} onChange={onChange} />
  );

  if (inline)
    return (
      <div className="flex items-center gap-2.5" title={hint}>
        <span className="text-[13px] font-medium text-muted-foreground">{t("teams.visibility.label")}</span>
        {control}
      </div>
    );

  return (
    <div className="flex min-h-11 flex-wrap items-center gap-3 rounded-lg bg-muted/50 px-3 py-1.5 sm:min-h-10">
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-[13px] font-medium">{t("teams.visibility.label")}</span>
        <span className="text-[12px] text-muted-foreground">{hint}</span>
      </span>
      {control}
    </div>
  );
}
