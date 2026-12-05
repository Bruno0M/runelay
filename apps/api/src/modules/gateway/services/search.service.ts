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

export const searchTools = async (
  organizationId: string,
  { query, source, limit }: SearchToolsInput,
  viewerId: string | null = null,
): Promise<Result<ToolSummary[]>> => {
  const tools = await listLiveTools(organizationId, viewerId);
  if (tools.error) return tools;
  const terms = (query ?? "").toLowerCase().split(/\s+/).filter(Boolean);
  const matches = tools.data
    .filter((tool) => !source || tool.source === source)
    .map((tool) => {
      const haystack = `${tool.source}.${tool.name} ${tool.description}`.toLowerCase();
      return { tool, score: terms.filter((term) => haystack.includes(term)).length };
    })
    .filter(({ score }) => terms.length === 0 || score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit ?? (terms.length ? SEARCH_DEFAULT_LIMIT : tools.data.length))
    .map(({ tool }) => tool);

  const linked = listSourceContextItems(organizationId, [...new Set(matches.map((tool) => tool.source))], viewerId);
  if (linked.error) return linked;
  const contexts = groupContext(linked.data);
  const described = new Set<string>();

  const detailed = matches.length <= SEARCH_DETAIL_LIMIT;
  return ok(
    matches.map((tool) => {
      const context = described.has(tool.source) ? undefined : contexts.get(tool.source);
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
