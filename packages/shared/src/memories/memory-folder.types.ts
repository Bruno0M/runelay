import type { z } from "zod";
import type {
  createMemoryFolderSchema,
  memoryFolderColorSchema,
  updateMemoryFolderSchema,
} from "./memory-folder.schema";

export type MemoryFolderColor = z.infer<typeof memoryFolderColorSchema>;
export type CreateMemoryFolderInput = z.infer<typeof createMemoryFolderSchema>;
export type UpdateMemoryFolderInput = z.infer<typeof updateMemoryFolderSchema>;

export interface MemoryFolderView {
  id: string;
  name: string;
  color: MemoryFolderColor;
  parentId: string | null;
  position: number;
  memoryCount: number;
}
