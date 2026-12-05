import { Link04Icon, SquareLock02Icon, UserGroupIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { Visibility } from "@runelay/shared";
import { useQuery } from "@tanstack/react-query";
import { motion } from "motion/react";
import { useState } from "react";
import { Button } from "@/components/ui/action/button";
import { UI_SPRING } from "@/components/ui/display/spring";
import { useT } from "@/lib/i18n";
import { useBulkSourceActions } from "@/modules/sources/hooks/use-bulk-source-actions";
import { licenseQuery } from "@/modules/system/api/system.api";
import { LicenseUpsell } from "@/modules/teams/components/license-upsell";
import { useCanPrivatize } from "@/modules/teams/hooks/use-can-privatize";
import { LinkContextDialog } from "./link-context-dialog";

interface SourceBulkBarProps {
  names: string[];
  onDone: () => void;
}

export function SourceBulkBar({ names, onDone }: SourceBulkBarProps) {
  const t = useT();
  const { data: license } = useQuery(licenseQuery);
  const { visibility } = useBulkSourceActions();
  const canPrivatize = useCanPrivatize("sources");
  const [linking, setLinking] = useState(false);

  const changeVisibility = (next: Visibility) => {
    visibility.mutate({ names, visibility: next });
    onDone();
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 12, scale: 0.98 }}
      transition={UI_SPRING}
      className="sticky bottom-4 z-10 mx-auto flex max-w-full flex-wrap items-center justify-center gap-1 rounded-xl bg-popover p-1.5 text-popover-foreground shadow-xl"
    >
      <span className="px-2 text-[13px] font-medium tabular-nums">{t.plural("teams.bulk.selected", names.length)}</span>
      {license?.licensed ? (
        <>
          <Button variant="ghost" size="sm" onClick={() => changeVisibility("shared")}>
            <HugeiconsIcon icon={UserGroupIcon} strokeWidth={1.6} />
            {t("teams.bulk.share")}
          </Button>
          {canPrivatize && (
            <Button variant="ghost" size="sm" onClick={() => changeVisibility("private")}>
              <HugeiconsIcon icon={SquareLock02Icon} strokeWidth={1.6} />
              {t("teams.bulk.makePrivate")}
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={() => setLinking(true)}>
            <HugeiconsIcon icon={Link04Icon} strokeWidth={1.6} />
            {t("teams.bulk.linkContext")}
          </Button>
        </>
      ) : (
        <LicenseUpsell className="px-2" />
      )}
      <LinkContextDialog names={names} open={linking} onOpenChange={setLinking} onLinked={onDone} />
    </motion.div>
  );
}
