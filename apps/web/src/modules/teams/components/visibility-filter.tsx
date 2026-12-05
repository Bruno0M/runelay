import type { Visibility } from "@runelay/shared";
import { SegmentedControl } from "@/components/ui/display/segmented-control";
import { useT } from "@/lib/i18n";

interface VisibilityFilterProps {
  value?: Visibility;
  onChange: (value: Visibility | undefined) => void;
  fullWidth?: boolean;
  className?: string;
}

export function VisibilityFilter({ value, onChange, fullWidth, className }: VisibilityFilterProps) {
  const t = useT();

  return (
    <SegmentedControl
      label={t("teams.visibility.label")}
      value={value ?? "all"}
      onChange={(next) => onChange(next === "all" ? undefined : next)}
      fullWidth={fullWidth}
      className={className}
      options={[
        { value: "all", label: t("teams.visibility.all") },
        { value: "shared", label: t("teams.visibility.shared") },
        { value: "private", label: t("teams.visibility.private") },
      ]}
    />
  );
}
