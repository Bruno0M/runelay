export type AuthMethod = "session" | "api_key";

export interface Principal {
  organizationId: string;
  userId: string | null;
  viewerId: string | null;
  apiKeyId: string | null;
  authMethod: AuthMethod;
}
