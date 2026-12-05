import { Add01Icon } from "@hugeicons/core-free-icons";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, m } from "motion/react";
import { useState } from "react";
import { PanelSection } from "@/components/layout/panel-section";
import { IconAction } from "@/components/ui/action/icon-action";
import { UI_SPRING } from "@/components/ui/display/spring";
import { useT } from "@/lib/i18n";
import { memoryFoldersQuery } from "@/modules/memory/api/memory-folders.api";
import { useActiveMemoryFolder } from "@/modules/memory/hooks/use-active-memory-folder";
import { findFolder, folderTotal, orderFolders } from "@/modules/memory/utils/memory-folders";
import { useCan } from "@/modules/teams/hooks/use-can";
import { MemoryFolderDialog } from "./memory-folder-dialog";
import { MemoryFolderNavItem } from "./memory-folder-nav-item";

interface MemoryFolderSectionProps {
  scope: string;
  onNavigate?: () => void;
}

export function MemoryFolderSection({ scope, onNavigate }: MemoryFolderSectionProps) {
  const t = useT();
  const canManage = useCan("folders.manage");
  const [creating, setCreating] = useState(false);
  const { data: folders = [] } = useQuery(memoryFoldersQuery);
  const { onMemory, folder: activeFolder } = useActiveMemoryFolder();
  const selected = findFolder(folders, activeFolder);
  const openRoot = selected?.parentId ?? selected?.id;
  const visible = orderFolders(folders).filter((folder) => !folder.parentId || folder.parentId === openRoot);
  const shared = { scope, activeFolder, onMemory, folders, manageable: canManage, onNavigate };

  return (
    <PanelSection
      label="memory.folders.label"
      collapsible
      action={
        canManage && (
          <IconAction
            icon={Add01Icon}
            label={t("memory.folders.create")}
            onClick={() => setCreating(true)}
            className="size-6 text-muted-foreground"
          />
        )
      }
    >
      <ul className="flex flex-col gap-0.5">
        <AnimatePresence initial={false}>
          {visible.map((folder) => (
            <m.li
              key={folder.id}
              layout
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ ...UI_SPRING, mass: 0.7 }}
              className="overflow-hidden"
            >
              <MemoryFolderNavItem
                {...shared}
                id={folder.id}
                name={folder.name}
                folder={folder}
                nested={Boolean(folder.parentId)}
                count={folder.parentId ? folder.memoryCount : folderTotal(folder, folders)}
              />
            </m.li>
          ))}
        </AnimatePresence>
      </ul>
      <MemoryFolderDialog open={creating} onOpenChange={setCreating} folders={folders} />
    </PanelSection>
  );
}
