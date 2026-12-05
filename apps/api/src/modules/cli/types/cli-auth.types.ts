export type CliAuthRowStatus = "pending" | "approved" | "consumed";

export interface CliAuthOrigin {
  ip: string | null;
  userAgent: string | null;
}

export interface NewCliAuthRequest extends CliAuthOrigin {
  code: string;
  pollTokenHash: string;
  device: string;
  expiresAt: string;
}

export interface ConsumedCliAuthRow {
  sealedKey: string;
  code: string;
  organizationId: string;
  organizationName: string;
}
