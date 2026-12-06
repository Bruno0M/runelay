import type { ApiKeyView, AuditEventView, CreateApiKeyInput, CreatedApiKeyView, Page } from "@runelay/shared";
import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import { api } from "@/lib/api-client";

export const apiKeysQuery = queryOptions({
  queryKey: ["api-keys"],
  queryFn: () => api.get<ApiKeyView[]>("/api-keys"),
});

export const ownApiKeysQuery = (query = "") =>
  queryOptions({
    queryKey: ["api-keys", "own", { query }],
    queryFn: () =>
      api.get<ApiKeyView[]>(`/api-keys?${new URLSearchParams({ owner: "me", ...(query ? { query } : {}) })}`),
  });

const ACTIVITY_PAGE_SIZE = 30;

export const apiKeyActivityQuery = (id: string) =>
  infiniteQueryOptions({
    queryKey: ["api-keys", id, "activity"],
    queryFn: ({ pageParam }) =>
      api.get<Page<AuditEventView>>(
        `/api-keys/${encodeURIComponent(id)}/activity?cursor=${pageParam}&limit=${ACTIVITY_PAGE_SIZE}`,
      ),
    initialPageParam: 0,
    getNextPageParam: (page) => page.nextCursor,
  });

export const createApiKey = (input: CreateApiKeyInput) => api.post<CreatedApiKeyView>("/api-keys", input);

export const deleteApiKey = (id: string) => api.delete<null>(`/api-keys/${encodeURIComponent(id)}`);
