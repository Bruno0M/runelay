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
    <div className="flex min-h-11 flex-wrap items-center gap-3 rounded-lg bg-muted/50 px-3 py-1.5 sm:min-h-10">
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-[13px] font-medium">{t("memory.folders.field")}</span>
        <span className="text-[12px] text-muted-foreground">{t("memory.folders.rowDescription")}</span>
      </span>
      <MemoryFolderPicker
        folders={folders}
        value={memory.folderId}
        align="end"
        onChange={(folderId) => move.mutate({ slugs: [memory.slug], folderId })}
      />
    </div>
  );
}
