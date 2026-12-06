import { Delete02Icon, FolderTransferIcon, SquareLock02Icon, UserGroupIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { MemoryFolderView, Visibility } from "@runelay/shared";
import { useQuery } from "@tanstack/react-query";
import { m } from "motion/react";
import { useState } from "react";
import { Button } from "@/components/ui/action/button";
import { UI_SPRING } from "@/components/ui/display/spring";
import { ConfirmPopover } from "@/components/ui/overlay/confirm-popover";
import { useT } from "@/lib/i18n";
import { useDeleteMemories } from "@/modules/memory/hooks/use-delete-memories";
import { useMoveMemories } from "@/modules/memory/hooks/use-move-memories";
import { useSetMemoriesVisibility } from "@/modules/memory/hooks/use-set-memories-visibility";
import { licenseQuery } from "@/modules/system/api/system.api";
import { LicenseUpsell } from "@/modules/teams/components/license-upsell";
import { useCan } from "@/modules/teams/hooks/use-can";
import { useCanPrivatize } from "@/modules/teams/hooks/use-can-privatize";
import { MemoryFolderPicker } from "./memory-folder-picker";

interface MemoryBulkBarProps {
  slugs: string[];
  folders: MemoryFolderView[];
  onDone: () => void;
}

export function MemoryBulkBar({ slugs, folders, onDone }: MemoryBulkBarProps) {
  const t = useT();
  const { data: license } = useQuery(licenseQuery);
  const move = useMoveMemories();
  const visibility = useSetMemoriesVisibility();
  const canPrivatize = useCanPrivatize("memories");
  const remove = useDeleteMemories();
  const canDelete = useCan("memories.delete");
  const [confirming, setConfirming] = useState(false);

  const changeVisibility = (next: Visibility) => {
    visibility.mutate({ slugs, visibility: next });
    onDone();
  };

  return (
    <m.div
      initial={{ opacity: 0, y: 12, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 12, scale: 0.98 }}
      transition={UI_SPRING}
      className="sticky bottom-4 z-10 mx-auto flex w-fit max-w-full items-center gap-1 overflow-x-auto whitespace-nowrap rounded-xl bg-popover p-1.5 text-popover-foreground shadow-xl"
    >
      <span className="shrink-0 px-2 text-[13px] font-medium tabular-nums">
        {t.plural("teams.bulk.selected", slugs.length)}
      </span>
      <MemoryFolderPicker
        folders={folders}
        side="top"
        align="center"
        onChange={(folderId) => {
          move.mutate({ slugs, folderId });
          onDone();
        }}
        trigger={
          <Button variant="ghost" size="sm">
            <HugeiconsIcon icon={FolderTransferIcon} strokeWidth={1.6} />
            {t("memory.folders.move")}
          </Button>
        }
      />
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
        </>
      ) : (
        <LicenseUpsell className="px-2" />
      )}
      {canDelete && (
        <ConfirmPopover
          open={confirming}
          onOpenChange={setConfirming}
          side="top"
          align="center"
          trigger={
            <Button variant="ghost" size="sm">
              <HugeiconsIcon icon={Delete02Icon} strokeWidth={1.6} />
              {t("memory.delete.label")}
            </Button>
          }
          title={t.plural("memory.bulk.deleteTitle", slugs.length)}
          description={t("memory.bulk.deleteDescription")}
          confirmLabel={t("memory.delete.label")}
          onConfirm={() => {
            remove.mutate({ slugs });
            onDone();
          }}
        />
      )}
    </m.div>
  );
}
