import { Delete02Icon, FolderAddIcon, MoreHorizontalIcon, PencilEdit02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { MEMORY_FOLDER_NONE, type MemoryFolderView } from "@runelay/shared";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/action/button";
import { IconAction } from "@/components/ui/action/icon-action";
import { SegmentedControl } from "@/components/ui/display/segmented-control";
import { ConfirmPopover } from "@/components/ui/overlay/confirm-popover";
import { DropdownMenu } from "@/components/ui/overlay/dropdown-menu";
import { DropdownMenuItem } from "@/components/ui/overlay/dropdown-menu-item";
import { useT } from "@/lib/i18n";
import { isDraftFolder, useMemoryFolderActions } from "@/modules/memory/hooks/use-memory-folder-actions";
import { findFolder, folderTotal, orderFolders } from "@/modules/memory/utils/memory-folders";
import { useCan } from "@/modules/teams/hooks/use-can";
import { MemoryFolderDialog } from "./memory-folder-dialog";
import { MemoryFolderDot } from "./memory-folder-dot";

const ALL = "all";

interface MemoryFolderStripProps {
  folders: MemoryFolderView[];
  value?: string;
  onChange: (folder: string | undefined) => void;
}

export function MemoryFolderStrip({ folders, value, onChange }: MemoryFolderStripProps) {
  const t = useT();
  const { remove } = useMemoryFolderActions();
  const canManage = useCan("folders.manage");
  const moreRef = useRef<HTMLButtonElement>(null);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const selected = findFolder(folders, value);
  const openRoot = selected?.parentId ?? selected?.id;
  const visible = orderFolders(folders).filter((folder) => !folder.parentId || folder.parentId === openRoot);
  const count = (total: number) => <span className="text-[11px] text-muted-foreground tabular-nums">{total}</span>;

  const options = [
    { value: ALL, label: t("memory.folders.all") },
    ...visible.map((folder) => ({
      value: folder.id,
      label: folder.name,
      leading: <MemoryFolderDot color={folder.color} className={folder.parentId ? "size-1.5" : undefined} />,
      trailing: count(folder.parentId ? folder.memoryCount : folderTotal(folder, folders)),
      ariaLabel: `${folder.name}, ${t.plural("memory.folders.count", folderTotal(folder, folders))}`,
    })),
    { value: MEMORY_FOLDER_NONE, label: t("memory.folders.none"), leading: <MemoryFolderDot /> },
  ];

  return (
    <div className="flex min-w-0 items-center gap-1">
      <SegmentedControl
        label={t("memory.folders.label")}
        value={value ?? ALL}
        onChange={(next) => onChange(next === ALL ? undefined : next)}
        options={options}
        className="min-w-0"
      />
      {canManage && (
        <IconAction icon={FolderAddIcon} label={t("memory.folders.create")} onClick={() => setCreating(true)} />
      )}
      {canManage && selected && !isDraftFolder(selected.id) && (
        <DropdownMenu
          open={menuOpen}
          onOpenChange={setMenuOpen}
          align="end"
          className="w-48"
          trigger={
            <Button ref={moreRef} variant="ghost" size="icon-sm" aria-label={t("memory.folders.more")}>
              <HugeiconsIcon icon={MoreHorizontalIcon} size={16} strokeWidth={1.6} />
            </Button>
          }
        >
          <DropdownMenuItem icon={PencilEdit02Icon} onSelect={() => setEditing(true)}>
            {t("memory.folders.edit")}
          </DropdownMenuItem>
          <DropdownMenuItem icon={Delete02Icon} destructive onSelect={() => setConfirming(true)}>
            {t("memory.folders.delete")}
          </DropdownMenuItem>
        </DropdownMenu>
      )}
      {selected && (
        <ConfirmPopover
          open={confirming}
          onOpenChange={setConfirming}
          anchorRef={moreRef}
          title={t("memory.folders.deleteTitle", { name: selected.name })}
          description={t("memory.folders.deleteDescription")}
          confirmLabel={t("memory.folders.delete")}
          onConfirm={() => {
            onChange(undefined);
            remove.mutate(selected);
          }}
        />
      )}
      <MemoryFolderDialog open={creating} onOpenChange={setCreating} folders={folders} />
      {selected && (
        <MemoryFolderDialog
          key={selected.id}
          open={editing}
          onOpenChange={setEditing}
          folders={folders}
          folder={selected}
        />
      )}
    </div>
  );
}
