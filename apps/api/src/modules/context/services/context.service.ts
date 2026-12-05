import {
  type ContextBriefView,
  type ContextClient,
  type ContextHitView,
  type ContextSearchInput,
  type MemoryFolderView,
  ok,
  type Result,
} from "@runelay/shared";
import {
  BRIEF_COMMENT_MARK,
  BRIEF_DESCRIPTION_MAX_CHARS,
  BRIEF_FIELD_CONTROL,
  BRIEF_FOLDER_HINT,
  BRIEF_FOOTER,
  BRIEF_MAX_CHARS,
  BRIEF_MEMORY_SHARE,
  BRIEF_MEMORY_TITLE,
  BRIEF_NAME_MAX_CHARS,
  BRIEF_PINNED_TITLE,
  BRIEF_SKILL_TITLE,
  BRIEF_TITLE,
  BRIEF_TRUNCATED,
  BRIEF_UNFILED_TITLE,
  FOLDER_INSTRUCTIONS,
  MEMORY_TYPE_TITLES,
  PINNED_TRUNCATED,
  SEARCH_BODY_HITS,
} from "@/modules/context/constants/context.constants";
import {
  listPinnedMemories,
  loadBriefSources,
  memoryBodies,
  searchContext,
} from "@/modules/context/repositories/context.repository";
import type { MemoryIndexRow, PinnedMemoryRow, SkillIndexRow } from "@/modules/context/types/context.types";
import { listFolders } from "@/modules/memory-folders/repositories/memory-folder.repository";

export { searchContext };

export const searchContextWithBodies = (
  organizationId: string,
  input: ContextSearchInput,
  viewerId: string | null = null,
): Result<(ContextHitView & { body?: string })[]> => {
  const hits = searchContext(organizationId, input, viewerId);
  if (hits.error) return hits;
  const top = hits.data
    .filter((hit) => hit.kind === "memory")
    .slice(0, SEARCH_BODY_HITS)
    .map((hit) => hit.slug);
  const bodies = memoryBodies(organizationId, top);
  if (bodies.error) return bodies;
  return ok(
    hits.data.map((hit) => {
      const body = hit.kind === "memory" ? bodies.data.get(hit.slug) : undefined;
      return body === undefined ? hit : { ...hit, body };
    }),
  );
};

const firstSentence = (text: string) => (text.split(/(?<=[.!?])\s/)[0] ?? "").trim().slice(0, 200);

const stripCommentMarks = (text: string): string => {
  const stripped = text.replace(BRIEF_COMMENT_MARK, "");
  return stripped === text ? text : stripCommentMarks(stripped);
};

const briefField = (text: string, max: number) =>
  stripCommentMarks(text.replace(BRIEF_FIELD_CONTROL, " ")).replace(/\s+/g, " ").trim().slice(0, max);

const briefName = (name: string) => briefField(name, BRIEF_NAME_MAX_CHARS);

const briefDescription = (description: string) => briefField(description, BRIEF_DESCRIPTION_MAX_CHARS);

const renderPinned = (pinned: PinnedMemoryRow[]) =>
  pinned.length === 0
    ? ""
    : [
        BRIEF_PINNED_TITLE,
        ...pinned.map(({ slug, name, description }) => {
          const summary = briefDescription(description);
          return `- **${briefName(name)}** (\`${slug}\`)${summary ? `: ${summary}` : ""}`;
        }),
      ].join("\n");

const fitLines = (title: string, lines: string[], budget: number, truncated = BRIEF_TRUNCATED) => {
  const kept: string[] = [title];
  let used = title.length + 1;
  for (const line of lines) {
    if (used + line.length + 1 + truncated.length > budget) {
      kept.push(truncated);
      break;
    }
    kept.push(line);
    used += line.length + 1;
  }
  return kept.join("\n");
};

const memoryLine = (memory: MemoryIndexRow) => {
  const summary = briefDescription(memory.description);
  return `- ${briefName(memory.name)} (\`${memory.slug}\`)${summary ? `: ${summary}` : ""}`;
};

const orderFolders = (folders: MemoryFolderView[]) =>
  folders
    .filter((folder) => folder.parentId === null)
    .flatMap((root) => [root, ...folders.filter((folder) => folder.parentId === root.id)]);

const folderLabel = (folder: MemoryFolderView, folders: MemoryFolderView[]) => {
  const parent = folders.find((item) => item.id === folder.parentId);
  return parent ? `${briefName(parent.name)} / ${briefName(folder.name)}` : briefName(folder.name);
};

const typeLines = (memories: MemoryIndexRow[]) =>
  memories.flatMap((memory, index) =>
    memories[index - 1]?.type === memory.type
      ? [memoryLine(memory)]
      : [`### ${MEMORY_TYPE_TITLES[memory.type]}`, memoryLine(memory)],
  );

const folderLines = (memories: MemoryIndexRow[], folders: MemoryFolderView[]) =>
  [
    ...orderFolders(folders).map((folder) => ({
      title: folderLabel(folder, folders),
      items: memories.filter((memory) => memory.folderId === folder.id),
    })),
    { title: BRIEF_UNFILED_TITLE, items: memories.filter((memory) => memory.folderId === null) },
  ]
    .filter((group) => group.items.length > 0)
    .flatMap((group) => [`### ${group.title} (${group.items.length})`, ...group.items.map(memoryLine)]);

const memoryLines = (memories: MemoryIndexRow[], folders: MemoryFolderView[]) =>
  folders.length ? folderLines(memories, folders) : typeLines(memories);

const folderHint = (folders: MemoryFolderView[], budget: number) => {
  if (folders.length === 0) return "";
  const list = orderFolders(folders).map((folder) => `${folderLabel(folder, folders)} (${folder.memoryCount})`);
  const hint = `${FOLDER_INSTRUCTIONS}: ${list.join(", ")}.`;
  const limit = Math.floor(budget / 2);
  return hint.length > limit ? `${hint.slice(0, Math.max(0, limit - 3))}...` : hint;
};

const skillLines = (skills: SkillIndexRow[]) =>
  skills.map((skill) => {
    const summary = firstSentence(briefDescription(skill.description));
    return `- ${briefName(skill.name)} (\`${skill.slug}\`)${summary ? `: ${summary}` : ""}`;
  });

export const pinnedInstructions = (
  organizationId: string,
  budget: number,
  viewerId: string | null = null,
): Result<string> => {
  const pinned = listPinnedMemories(organizationId, viewerId);
  if (pinned.error) return pinned;
  const folders = listFolders(organizationId, viewerId);
  if (folders.error) return folders;
  const hint = folderHint(folders.data, budget);
  const lines = pinned.data.map(({ slug, name }) => `- ${briefName(name)} (${slug})`);
  const rules = lines.length
    ? fitLines(BRIEF_PINNED_TITLE, lines, budget - (hint ? hint.length + 2 : 0), PINNED_TRUNCATED)
    : "";
  return ok([rules, hint].filter(Boolean).join("\n\n"));
};

export const buildBrief = (
  organizationId: string,
  client: ContextClient,
  viewerId: string | null = null,
): Result<ContextBriefView> => {
  const sources = loadBriefSources(organizationId, viewerId);
  if (sources.error) return sources;
  const { pinned, memories, skills, folders } = sources.data;
  const head = [BRIEF_TITLE, renderPinned(pinned)].filter(Boolean).join("\n\n");
  const footer = folders.length ? `${BRIEF_FOOTER}\n${BRIEF_FOLDER_HINT}` : BRIEF_FOOTER;
  const budget = Math.max(0, BRIEF_MAX_CHARS - head.length - footer.length - 8);
  const memoryBudget = Math.floor(budget * (skills.length ? BRIEF_MEMORY_SHARE : 1));
  const memorySection = memories.length
    ? fitLines(BRIEF_MEMORY_TITLE, memoryLines(memories, folders), memoryBudget)
    : "";
  const skillBudget = budget - memorySection.length;
  const skillSection = skills.length ? fitLines(BRIEF_SKILL_TITLE, skillLines(skills), skillBudget) : "";
  const markdown = [head, memorySection, skillSection, footer].filter(Boolean).join("\n\n");
  return ok({ client, markdown, pinnedCount: pinned.length, skillCount: skills.length });
};
