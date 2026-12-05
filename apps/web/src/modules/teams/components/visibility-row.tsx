import type { Visibility } from "@runelay/shared";
import { useT } from "@/lib/i18n";
import { type PrivatizeArea, useCanPrivatize } from "@/modules/teams/hooks/use-can-privatize";
import { VisibilityControl } from "./visibility-control";

interface VisibilityRowProps {
  area: PrivatizeArea;
  value: Visibility;
  onChange: (value: Visibility) => void;
}

export function VisibilityRow({ area, value, onChange }: VisibilityRowProps) {
  const t = useT();
  const canPrivatize = useCanPrivatize(area);
  const locked = value === "shared" && !canPrivatize;

  return (
    <div className="flex min-h-11 flex-wrap items-center gap-3 rounded-lg bg-muted/50 px-3 py-1.5 sm:min-h-10">
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-[13px] font-medium">{t("teams.visibility.label")}</span>
        <span className="text-[12px] text-muted-foreground">
          {t(locked ? "teams.visibility.lockedHint" : "teams.visibility.description")}
        </span>
      </span>
      {locked ? (
        <span className="rounded-full bg-foreground/[0.06] px-2.5 py-1 text-[12px] font-medium text-muted-foreground">
          {t("teams.visibility.shared")}
        </span>
      ) : (
        <VisibilityControl value={value} onChange={onChange} />
      )}
    </div>
  );
}
