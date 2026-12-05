import { ok, type Result } from "@runelay/shared";
import { listLiveTools } from "@/modules/connectors/services/connection.service";
import {
  SEARCH_DEFAULT_LIMIT,
  SEARCH_DETAIL_LIMIT,
  SEARCH_PREVIEW_LENGTH,
} from "@/modules/gateway/constants/gateway.constants";
import type { SearchToolsInput, SourceContextSummary, ToolSummary } from "@/modules/gateway/types/gateway.types";
import { listSourceContextItems } from "@/modules/sources/repositories/source-context.repository";
import type { SourceContextItemRow } from "@/modules/sources/types/source.types";

const groupContext = (rows: SourceContextItemRow[]) => {
  const grouped = new Map<string, SourceContextSummary>();
  for (const { source, kind, slug, name, description } of rows) {
    const entry = grouped.get(source) ?? { source, memories: [], skills: [] };
    (kind === "memory" ? entry.memories : entry.skills).push({ slug, name, description });
    grouped.set(source, entry);
  }
  return grouped;
};

export const loadSourceContexts = (
  organizationId: string,
  sources: string[],
  viewerId: string | null,
): Result<Map<string, SourceContextSummary>> => {
  const linked = listSourceContextItems(organizationId, [...new Set(sources)], viewerId);
  return linked.error ? linked : ok(groupContext(linked.data));
};

export const rankByQuery = <T>(entries: T[], text: (entry: T) => string, query = "", limit?: number): T[] => {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  return entries
    .map((entry) => {
      const haystack = text(entry).toLowerCase();
      return { entry, score: terms.filter((term) => haystack.includes(term)).length };
    })
    .filter(({ score }) => terms.length === 0 || score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit ?? (terms.length ? SEARCH_DEFAULT_LIMIT : entries.length))
    .map(({ entry }) => entry);
};

export const searchTools = async (
  organizationId: string,
  { query, source, limit }: SearchToolsInput,
  viewerId: string | null = null,
): Promise<Result<ToolSummary[]>> => {
  const tools = await listLiveTools(organizationId, viewerId);
  if (tools.error) return tools;
  const matches = rankByQuery(
    tools.data.filter((tool) => !source || tool.source === source),
    (tool) => `${tool.source}.${tool.name} ${tool.description}`,
    query,
    limit,
  );

  const contexts = loadSourceContexts(
    organizationId,
    matches.map((tool) => tool.source),
    viewerId,
  );
  if (contexts.error) return contexts;
  const described = new Set<string>();

  const detailed = matches.length <= SEARCH_DETAIL_LIMIT;
  return ok(
    matches.map((tool) => {
      const context = described.has(tool.source) ? undefined : contexts.data.get(tool.source);
      described.add(tool.source);
      return {
        name: `${tool.source}.${tool.name}`,
        description: detailed ? tool.description : tool.description.slice(0, SEARCH_PREVIEW_LENGTH),
        ...(detailed ? { inputSchema: tool.inputSchema } : {}),
        ...(context ? { context } : {}),
      };
    }),
  );
};
