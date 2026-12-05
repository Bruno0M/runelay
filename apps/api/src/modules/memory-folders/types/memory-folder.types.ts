import type { MemoryFolderView } from "@runelay/shared";

export type MemoryFolderRow = Omit<MemoryFolderView, "memoryCount">;
