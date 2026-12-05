import {
  type CreateMemoryFolderInput,
  fail,
  type MemoryFolderView,
  ok,
  type Result,
  type UpdateMemoryFolderInput,
} from "@runelay/shared";
import {
  FOLDER_NESTING_MESSAGE,
  FOLDER_SELF_PARENT_MESSAGE,
  FOLDER_WITH_CHILDREN_MESSAGE,
  folderMissingMessage,
  folderTakenMessage,
} from "@/modules/memory-folders/constants/memory-folder.constants";
import {
  deleteFolderRow,
  describeFolderSlot,
  findFolder,
  findFolderByRef,
  findFolderView,
  insertFolder,
  listFolders,
  updateFolderRow,
} from "@/modules/memory-folders/repositories/memory-folder.repository";
import type { MemoryFolderRow } from "@/modules/memory-folders/types/memory-folder.types";

export { listFolders as listMemoryFolders } from "@/modules/memory-folders/repositories/memory-folder.repository";

const folderNotFound = (id: string) => fail("MEMORY_FOLDER_NOT_FOUND", `Pasta "${id}" não encontrada.`);

const requireFolder = (organizationId: string, id: string): Result<MemoryFolderRow> => {
  const folder = findFolder(organizationId, id);
  if (folder.error) return folder;
  return folder.data ? ok(folder.data) : folderNotFound(id);
};

const viewOf = (organizationId: string, id: string, viewerId: string | null): Result<MemoryFolderView> => {
  const view = findFolderView(organizationId, id, viewerId);
  if (view.error) return view;
  return view.data ? ok(view.data) : folderNotFound(id);
};

const checkPlacement = (organizationId: string, id: string, parentId: string | null, name: string): Result<null> => {
  if (parentId === id) return fail("INVALID_INPUT", FOLDER_SELF_PARENT_MESSAGE);
  if (parentId) {
    const parent = requireFolder(organizationId, parentId);
    if (parent.error) return parent;
    if (parent.data.parentId) return fail("INVALID_INPUT", FOLDER_NESTING_MESSAGE);
  }
  const slot = describeFolderSlot(organizationId, id, parentId, name);
  if (slot.error) return slot;
  if (parentId && slot.data.children > 0) return fail("INVALID_INPUT", FOLDER_WITH_CHILDREN_MESSAGE);
  return slot.data.taken ? fail("ALREADY_EXISTS", folderTakenMessage(name)) : ok(null);
};

export const ensureMemoryFolder = (organizationId: string, folderId: string | null | undefined): Result<null> => {
  if (!folderId) return ok(null);
  const folder = requireFolder(organizationId, folderId);
  return folder.error ? folder : ok(null);
};

export const resolveMemoryFolder = (organizationId: string, ref: string): Result<MemoryFolderRow> => {
  const folder = findFolderByRef(organizationId, ref.trim());
  if (folder.error) return folder;
  if (folder.data) return ok(folder.data);
  const folders = listFolders(organizationId);
  if (folders.error) return folders;
  return fail(
    "MEMORY_FOLDER_NOT_FOUND",
    folderMissingMessage(
      ref,
      folders.data.map((item) => item.name),
    ),
  );
};

export const createMemoryFolder = (
  organizationId: string,
  input: CreateMemoryFolderInput,
  viewerId: string | null = null,
): Result<MemoryFolderView> => {
  const id = crypto.randomUUID();
  const placed = checkPlacement(organizationId, id, input.parentId ?? null, input.name);
  if (placed.error) return placed;
  const inserted = insertFolder(organizationId, id, input);
  return inserted.error ? inserted : viewOf(organizationId, id, viewerId);
};

export const updateMemoryFolder = (
  organizationId: string,
  id: string,
  input: UpdateMemoryFolderInput,
  viewerId: string | null = null,
): Result<MemoryFolderView> => {
  const current = requireFolder(organizationId, id);
  if (current.error) return current;
  if (input.name !== undefined || input.parentId !== undefined) {
    const parentId = input.parentId === undefined ? current.data.parentId : input.parentId;
    const placed = checkPlacement(organizationId, id, parentId, input.name ?? current.data.name);
    if (placed.error) return placed;
  }
  const updated = updateFolderRow(organizationId, id, input);
  return updated.error ? updated : viewOf(organizationId, id, viewerId);
};

export const deleteMemoryFolder = (organizationId: string, id: string): Result<null> => {
  const deleted = deleteFolderRow(organizationId, id);
  if (deleted.error) return deleted;
  return deleted.data ? ok(null) : folderNotFound(id);
};
