import { SquareLock02Icon, UserGroupIcon } from "@hugeicons/core-free-icons";
import type { Visibility } from "@runelay/shared";
import { useQuery } from "@tanstack/react-query";
import { SegmentedControl } from "@/components/ui/display/segmented-control";
import { useT } from "@/lib/i18n";
import { licenseQuery } from "@/modules/system/api/system.api";
import { LicenseUpsell } from "./license-upsell";

interface VisibilityControlProps {
  value: Visibility;
  onChange: (value: Visibility) => void;
  className?: string;
}

export function VisibilityControl({ value, onChange, className }: VisibilityControlProps) {
  const t = useT();
  const { data: license } = useQuery(licenseQuery);

  if (!license?.licensed) return <LicenseUpsell className={className} />;

  return (
    <SegmentedControl
      label={t("teams.visibility.label")}
      value={value}
      onChange={(next) => {
        if (next !== value) onChange(next);
      }}
      className={className}
      options={[
        { value: "shared", label: t("teams.visibility.shared"), icon: UserGroupIcon },
        { value: "private", label: t("teams.visibility.private"), icon: SquareLock02Icon },
      ]}
    />
  );
}
