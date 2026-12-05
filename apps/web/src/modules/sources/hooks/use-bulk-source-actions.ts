import type { BulkSourceContextInput, SourceView } from "@runelay/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { translateError, translatePlural } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import {
  sourceQuery,
  sourcesQuery,
  updateSourcesContext,
  updateSourcesVisibility,
} from "@/modules/sources/api/sources.api";

export type ContextMode = BulkSourceContextInput["mode"];

const mergeContext = (current: string[], next: string[], mode: ContextMode) => {
  if (mode === "replace") return next;
  if (mode === "remove") return current.filter((slug) => !next.includes(slug));
  return [...new Set([...current, ...next])];
};

export const useBulkSourceActions = () => {
  const queryClient = useQueryClient();

  const patch = async (names: string[], change: (source: SourceView) => SourceView) => {
    await queryClient.cancelQueries({ queryKey: sourcesQuery.queryKey });
    const list = queryClient.getQueryData(sourcesQuery.queryKey);
    const details = names.map((name) => ({ name, source: queryClient.getQueryData(sourceQuery(name).queryKey) }));
    if (list)
      queryClient.setQueryData(
        sourcesQuery.queryKey,
        list.map((source) => (names.includes(source.name) ? change(source) : source)),
      );
    for (const { name, source } of details)
      if (source) queryClient.setQueryData(sourceQuery(name).queryKey, change(source));
    return { list, details };
  };

  const rollback = (error: Error, snapshot: Awaited<ReturnType<typeof patch>> | undefined) => {
    if (snapshot?.list) queryClient.setQueryData(sourcesQuery.queryKey, snapshot.list);
    for (const { name, source } of snapshot?.details ?? [])
      if (source) queryClient.setQueryData(sourceQuery(name).queryKey, source);
    toast(translateError(error), "error");
  };

  const refresh = () => queryClient.invalidateQueries({ queryKey: sourcesQuery.queryKey });

  const visibility = useMutation({
    mutationFn: updateSourcesVisibility,
    onMutate: ({ names, visibility: next }) => patch(names, (source) => ({ ...source, visibility: next })),
    onSuccess: ({ updated }, { visibility: next }) =>
      toast(translatePlural(next === "private" ? "teams.bulk.madePrivate" : "teams.bulk.shared", updated)),
    onError: (error, _input, snapshot) => rollback(error, snapshot),
    onSettled: refresh,
  });

  const context = useMutation({
    mutationFn: updateSourcesContext,
    onMutate: ({ names, memories, skills, mode }) =>
      patch(names, (source) => ({
        ...source,
        context: {
          memories: mergeContext(source.context.memories, memories, mode),
          skills: mergeContext(source.context.skills, skills, mode),
        },
      })),
    onSuccess: ({ updated }) => toast(translatePlural("teams.bulk.linked", updated)),
    onError: (error, _input, snapshot) => rollback(error, snapshot),
    onSettled: refresh,
  });

  return { visibility, context };
};
