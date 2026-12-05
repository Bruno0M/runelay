import type { ApproveCliAuthInput, CliAuthRequestView } from "@runelay/shared";
import { api } from "@/lib/api-client";

export const findCliAuthRequest = (code: string) =>
  api.get<CliAuthRequestView>(`/cli/auth/requests/${encodeURIComponent(code)}`);

export const approveCliAuth = (input: ApproveCliAuthInput) => api.post<CliAuthRequestView>("/cli/auth/approve", input);
