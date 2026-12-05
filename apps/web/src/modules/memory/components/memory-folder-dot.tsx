import type { MemoryFolderColor } from "@runelay/shared";
import { cn } from "@/lib/utils";
import { FOLDER_DOT_CLASS } from "@/modules/memory/constants/memory-folder.constants";

interface MemoryFolderDotProps {
  color?: MemoryFolderColor;
  className?: string;
}

export function MemoryFolderDot({ color, className }: MemoryFolderDotProps) {
  return (
    <span
      aria-hidden
      className={cn(
        "size-2 shrink-0 rounded-full",
        color ? FOLDER_DOT_CLASS[color] : "bg-muted-foreground/40",
        className,
      )}
    />
  );
}
