import type { BulkMemoryVisibilityInput, MemoryListItemView, MemoryView, Page } from "@runelay/shared";
import { type InfiniteData, type QueryKey, useMutation, useQueryClient } from "@tanstack/react-query";
import { translateError, translatePlural } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import { memoryQuery, updateMemoriesVisibility } from "@/modules/memory/api/memories.api";

type ListData = InfiniteData<Page<MemoryListItemView>>;

interface VisibilitySnapshot {
  lists: [QueryKey, ListData | undefined][];
  details: [QueryKey, MemoryView | undefined][];
}

export const useSetMemoriesVisibility = () => {
  const queryClient = useQueryClient();

  const snapshot = async ({ slugs, visibility }: BulkMemoryVisibilityInput): Promise<VisibilitySnapshot> => {
    await queryClient.cancelQueries({ queryKey: ["memories", "list"] });
    const lists = queryClient.getQueriesData<ListData>({ queryKey: ["memories", "list"] });
    for (const [key, data] of lists) {
      if (!data) continue;
      queryClient.setQueryData<ListData>(key, {
        ...data,
        pages: data.pages.map((page) => ({
          ...page,
          items: page.items.map((item) => (slugs.includes(item.slug) ? { ...item, visibility } : item)),
        })),
      });
    }
    const details = slugs.map((slug): [QueryKey, MemoryView | undefined] => {
      const key = memoryQuery(slug).queryKey;
      const memory = queryClient.getQueryData(key);
      if (memory) queryClient.setQueryData(key, { ...memory, visibility });
      return [key, memory];
    });
    return { lists, details };
  };

  return useMutation({
    mutationFn: updateMemoriesVisibility,
    onMutate: snapshot,
    onSuccess: ({ updated }, { visibility }) =>
      toast(translatePlural(visibility === "private" ? "memory.bulk.madePrivate" : "memory.bulk.shared", updated)),
    onError: (error, _input, previous) => {
      for (const [key, data] of [...(previous?.lists ?? []), ...(previous?.details ?? [])])
        queryClient.setQueryData(key, data);
      toast(translateError(error), "error");
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["memories", "list"] });
      queryClient.invalidateQueries({ queryKey: ["memories", "detail"] });
      queryClient.invalidateQueries({ queryKey: ["memories", "folders"] });
      queryClient.invalidateQueries({ queryKey: ["memories", "graph"] });
    },
  });
};
