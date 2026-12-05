import type { MemoryFolderView, MemoryType } from "@runelay/shared";

export interface PinnedMemoryRow {
  slug: string;
  name: string;
  description: string;
}

export interface MemoryIndexRow {
  slug: string;
  name: string;
  description: string;
  type: MemoryType;
  folderId: string | null;
}

export interface SkillIndexRow {
  slug: string;
  name: string;
  description: string;
}

export interface BriefSources {
  folders: MemoryFolderView[];
  pinned: PinnedMemoryRow[];
  memories: MemoryIndexRow[];
  skills: SkillIndexRow[];
}
