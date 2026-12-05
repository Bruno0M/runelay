import type { MemoryView } from "@runelay/shared";
import { useQuery } from "@tanstack/react-query";
import { useT } from "@/lib/i18n";
import { memoryFoldersQuery } from "@/modules/memory/api/memory-folders.api";
import { useMoveMemories } from "@/modules/memory/hooks/use-move-memories";
import { MemoryFolderPicker } from "./memory-folder-picker";

interface MemoryFolderRowProps {
  memory: MemoryView;
}

export function MemoryFolderRow({ memory }: MemoryFolderRowProps) {
  const t = useT();
  const { data: folders = [] } = useQuery(memoryFoldersQuery);
  const move = useMoveMemories();

  return (
    <div className="flex items-center gap-2.5" title={t("memory.folders.rowDescription")}>
      <span className="text-[13px] font-medium text-muted-foreground">{t("memory.folders.field")}</span>
      <MemoryFolderPicker
        folders={folders}
        value={memory.folderId}
        align="end"
        onChange={(folderId) => move.mutate({ slugs: [memory.slug], folderId })}
      />
    </div>
  );
}
