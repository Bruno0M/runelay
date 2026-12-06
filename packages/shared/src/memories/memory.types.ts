import type { z } from "zod";
import type { Visibility } from "../visibility/visibility.types";
import type {
  bulkMemoryDeleteSchema,
  bulkMemoryFolderSchema,
  bulkMemoryVisibilitySchema,
  createMemorySchema,
  importedMemorySchema,
  importMemoriesSchema,
  listMemoriesSchema,
  memoryImportItemSchema,
  memoryListToolSchema,
  memoryTypeSchema,
  memoryUpdateToolSchema,
  memoryWriteSchema,
  updateMemorySchema,
} from "./memory.schema";
import type { MemoryFolderView } from "./memory-folder.types";

export type MemoryType = z.infer<typeof memoryTypeSchema>;
export type CreateMemoryInput = z.infer<typeof createMemorySchema>;
export type UpdateMemoryInput = z.infer<typeof updateMemorySchema>;
export type ListMemoriesInput = z.infer<typeof listMemoriesSchema>;
export type ImportMemoriesInput = z.infer<typeof importMemoriesSchema>;
export type ImportedMemoryInput = z.infer<typeof importedMemorySchema>;
export type MemoryWriteInput = z.infer<typeof memoryWriteSchema>;
export type MemoryImportItemInput = z.infer<typeof memoryImportItemSchema>;
export type BulkMemoryFolderInput = z.infer<typeof bulkMemoryFolderSchema>;
export type BulkMemoryVisibilityInput = z.infer<typeof bulkMemoryVisibilitySchema>;
export type MemoryListToolInput = z.infer<typeof memoryListToolSchema>;
export type MemoryUpdateToolInput = z.infer<typeof memoryUpdateToolSchema>;
export type BulkMemoryDeleteInput = z.infer<typeof bulkMemoryDeleteSchema>;

export interface BulkDeleteView {
  deleted: number;
}

export interface ImportResultView {
  imported: number;
  written: number;
  skipped: string[];
  unchanged: string[];
}

export interface MemoryListItemView {
  slug: string;
  name: string;
  description: string;
  type: MemoryType;
  pinned: boolean;
  linkCount: number;
  backlinkCount: number;
  visibility: Visibility;
  folderId: string | null;
  updatedAt: string;
}

export interface MemoryView extends MemoryListItemView {
  body: string;
  links: string[];
  backlinks: string[];
  brokenLinks: string[];
  createdAt: string;
}

export interface MemoryVersionView {
  id: number;
  name: string;
  description: string;
  body: string;
  createdAt: string;
}

export interface MemoryRefView {
  slug: string;
  name: string;
  updatedAt: string;
}

export interface MemoryHealthView {
  staleDays: number;
  stale: MemoryRefView[];
  brokenLinks: { from: string; to: string }[];
  isolated: MemoryRefView[];
  total: number;
}

export interface MemoryGraphNodeView {
  slug: string;
  name: string;
  type: MemoryType;
  pinned: boolean;
  folderId: string | null;
  degree: number;
}

export interface MemoryGraphEdgeView {
  source: string;
  target: string;
}

export interface MemoryGraphView {
  nodes: MemoryGraphNodeView[];
  edges: MemoryGraphEdgeView[];
  folders: MemoryFolderView[];
}
