import type { CreateMemoryFolderInput, MemoryFolderView, UpdateMemoryFolderInput } from "@runelay/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { translate, translateError } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import {
  createMemoryFolder,
  deleteMemoryFolder,
  memoryFoldersQuery,
  updateMemoryFolder,
} from "@/modules/memory/api/memory-folders.api";

const DRAFT_PREFIX = "draft:";

export const isDraftFolder = (id: string) => id.startsWith(DRAFT_PREFIX);

export const useMemoryFolderActions = () => {
  const queryClient = useQueryClient();
  const key = memoryFoldersQuery.queryKey;

  const patch = async (change: (folders: MemoryFolderView[]) => MemoryFolderView[]) => {
    await queryClient.cancelQueries({ queryKey: key });
    const previous = queryClient.getQueryData(key);
    if (previous) queryClient.setQueryData(key, change(previous));
    return previous;
  };

  const rollback = (error: Error, previous: MemoryFolderView[] | undefined) => {
    if (previous) queryClient.setQueryData(key, previous);
    toast(translateError(error), "error");
  };

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: key });
    queryClient.invalidateQueries({ queryKey: ["memories", "graph"] });
  };

  const create = useMutation({
    mutationFn: createMemoryFolder,
    onMutate: (input: CreateMemoryFolderInput) =>
      patch((folders) => [
        ...folders,
        {
          id: `${DRAFT_PREFIX}${crypto.randomUUID()}`,
          name: input.name,
          color: input.color,
          parentId: input.parentId ?? null,
          position: folders.length,
          memoryCount: 0,
        },
      ]),
    onSuccess: (folder) => toast(translate("memory.folders.created", { name: folder.name })),
    onError: (error, _input, previous) => rollback(error, previous),
    onSettled: refresh,
  });

  const update = useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateMemoryFolderInput }) => updateMemoryFolder(id, input),
    onMutate: ({ id, input }) =>
      patch((folders) => folders.map((folder) => (folder.id === id ? { ...folder, ...input } : folder))),
    onSuccess: () => toast(translate("memory.folders.saved")),
    onError: (error, _input, previous) => rollback(error, previous),
    onSettled: refresh,
  });

  const remove = useMutation({
    mutationFn: (folder: MemoryFolderView) => deleteMemoryFolder(folder.id),
    onMutate: (removed) =>
      patch((folders) =>
        folders
          .filter((folder) => folder.id !== removed.id)
          .map((folder) => (folder.parentId === removed.id ? { ...folder, parentId: null } : folder)),
      ),
    onSuccess: (_data, folder) => toast(translate("memory.folders.removed", { name: folder.name })),
    onError: (error, _folder, previous) => rollback(error, previous),
    onSettled: () => {
      refresh();
      queryClient.invalidateQueries({ queryKey: ["memories", "list"] });
      queryClient.invalidateQueries({ queryKey: ["memories", "detail"] });
    },
  });

  return { create, update, remove };
};
