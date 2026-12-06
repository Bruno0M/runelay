import type { CreateSecretInput, SecretView, UpdateSecretInput } from "@runelay/shared";
import { queryOptions } from "@tanstack/react-query";
import { api } from "@/lib/api-client";

export const secretsQuery = queryOptions({
  queryKey: ["secrets"],
  queryFn: () => api.get<SecretView[]>("/secrets"),
});

export const createSecret = (input: CreateSecretInput) => api.post<SecretView>("/secrets", input);

export const updateSecret = (id: string, input: UpdateSecretInput) =>
  api.patch<SecretView>(`/secrets/${encodeURIComponent(id)}`, input);

export const deleteSecret = (id: string) => api.delete<null>(`/secrets/${encodeURIComponent(id)}`);
