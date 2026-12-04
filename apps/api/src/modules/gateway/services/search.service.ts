import { ok, type Result } from "@runelay/shared";
import { listLiveTools } from "@/modules/connectors/services/connection.service";
import {
  SEARCH_DEFAULT_LIMIT,
  SEARCH_DETAIL_LIMIT,
  SEARCH_PREVIEW_LENGTH,
} from "@/modules/gateway/constants/gateway.constants";
import type { SearchToolsInput, ToolSummary } from "@/modules/gateway/types/gateway.types";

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
): Promise<Result<ToolSummary[]>> => {
  const tools = await listLiveTools(organizationId);
  if (tools.error) return tools;
  const matches = rankByQuery(
    tools.data.filter((tool) => !source || tool.source === source),
    (tool) => `${tool.source}.${tool.name} ${tool.description}`,
    query,
    limit,
  );

  const detailed = matches.length <= SEARCH_DETAIL_LIMIT;
  return ok(
    matches.map((tool) => ({
      name: `${tool.source}.${tool.name}`,
      description: detailed ? tool.description : tool.description.slice(0, SEARCH_PREVIEW_LENGTH),
      ...(detailed ? { inputSchema: tool.inputSchema } : {}),
    })),
  );
};
