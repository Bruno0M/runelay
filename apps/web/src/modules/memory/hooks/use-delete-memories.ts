import type { BulkMemoryDeleteInput, MemoryListItemView, Page } from "@runelay/shared";
import { type InfiniteData, type QueryKey, useMutation, useQueryClient } from "@tanstack/react-query";
import { translateError, translatePlural } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import { deleteMemories, memoryQuery } from "@/modules/memory/api/memories.api";

type ListData = InfiniteData<Page<MemoryListItemView>>;

export const useDeleteMemories = () => {
  const queryClient = useQueryClient();

  const snapshot = async ({ slugs }: BulkMemoryDeleteInput): Promise<[QueryKey, ListData | undefined][]> => {
    await queryClient.cancelQueries({ queryKey: ["memories", "list"] });
    const lists = queryClient.getQueriesData<ListData>({ queryKey: ["memories", "list"] });
    for (const [key, data] of lists) {
      if (!data) continue;
      queryClient.setQueryData<ListData>(key, {
        ...data,
        pages: data.pages.map((page) => ({ ...page, items: page.items.filter((item) => !slugs.includes(item.slug)) })),
      });
    }
    return lists;
  };

  return useMutation({
    mutationFn: deleteMemories,
    onMutate: snapshot,
    onSuccess: ({ deleted }, { slugs }) => {
      for (const slug of slugs) queryClient.removeQueries({ queryKey: memoryQuery(slug).queryKey });
      toast(translatePlural("memory.bulk.deleted", deleted));
    },
    onError: (error, _input, previous) => {
      for (const [key, data] of previous ?? []) queryClient.setQueryData(key, data);
      toast(translateError(error), "error");
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["memories"] }),
  });
};
