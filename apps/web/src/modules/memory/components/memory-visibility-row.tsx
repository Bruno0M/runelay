import type { MemoryView, Visibility } from "@runelay/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { translate, translateError } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import { memoryQuery, updateMemory } from "@/modules/memory/api/memories.api";
import { useMemoryCache } from "@/modules/memory/hooks/use-memory-cache";
import { VisibilityRow } from "@/modules/teams/components/visibility-row";

interface MemoryVisibilityRowProps {
  memory: MemoryView;
}

export function MemoryVisibilityRow({ memory }: MemoryVisibilityRowProps) {
  const queryClient = useQueryClient();
  const storeMemory = useMemoryCache();
  const detailKey = memoryQuery(memory.slug).queryKey;

  const change = useMutation({
    mutationFn: (visibility: Visibility) => updateMemory(memory.slug, { visibility }),
    onMutate: (visibility) => {
      const previous = queryClient.getQueryData(detailKey);
      if (previous) queryClient.setQueryData(detailKey, { ...previous, visibility });
      return previous;
    },
    onSuccess: (updated) => {
      storeMemory(updated);
      toast(
        translate(
          updated.visibility === "private" ? "teams.visibility.changedPrivate" : "teams.visibility.changedShared",
        ),
      );
    },
    onError: (error, _visibility, previous) => {
      if (previous) queryClient.setQueryData(detailKey, previous);
      toast(translateError(error), "error");
    },
  });

  return <VisibilityRow area="memories" value={memory.visibility} onChange={(next) => change.mutate(next)} inline />;
}
