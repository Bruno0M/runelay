import type { MemoryFolderView } from "@runelay/shared";

export const orderFolders = (folders: MemoryFolderView[]) =>
  folders
    .filter((folder) => folder.parentId === null)
    .flatMap((root) => [root, ...folders.filter((folder) => folder.parentId === root.id)]);

export const findFolder = (folders: MemoryFolderView[] | undefined, id: string | null | undefined) =>
  id ? folders?.find((folder) => folder.id === id) : undefined;

export const folderTotal = (folder: MemoryFolderView, folders: MemoryFolderView[]) =>
  folders.reduce(
    (total, child) => (child.parentId === folder.id ? total + child.memoryCount : total),
    folder.memoryCount,
  );
