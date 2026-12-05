import type { Result, SourceStatus } from "@runelay/shared";
import type { JsonSchema, Tool, ToolArgs } from "@/modules/connectors/types/connector.types";

export interface SearchToolsInput {
  query?: string;
  source?: string;
  limit?: number;
}

export interface ContextItemSummary {
  slug: string;
  name: string;
  description: string;
}

export interface SourceContextSummary {
  source: string;
  memories: ContextItemSummary[];
  skills: ContextItemSummary[];
}

export interface ToolSummary {
  name: string;
  description: string;
  inputSchema?: JsonSchema;
  context?: SourceContextSummary;
}

export interface ExecuteOutput {
  result: unknown;
  logs: string[];
}

export type ToolFn = (args?: ToolArgs) => Promise<Result<unknown>>;

export type ToolSet = Record<string, ToolFn>;

export type LazyToolSet = (name: string) => Promise<Result<ToolFn>>;

export type ToolNamespace = Record<string, ToolSet | LazyToolSet>;

export interface CodemodeEntry {
  path: string;
  description: string;
  context?: SourceContextSummary;
}

export interface GatewayCaller {
  organizationId: string;
  apiKeyId: string | null;
  viewerId: string | null;
}

export interface ConnectorCatalog {
  sources: { name: string; status: SourceStatus }[];
  toolsOf: (source: string) => Promise<Result<Tool[]>>;
}
