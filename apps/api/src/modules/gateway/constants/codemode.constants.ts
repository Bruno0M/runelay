import type { SourceStatus } from "@runelay/shared";

export const BUILTIN_NAMESPACES = {
  runelay: "the user's memories, skills, connections and the secrets granted to this API key",
  codemode: "search({ query }) finds methods anywhere; describe({ path }) returns their TypeScript types",
} as const;

export const RESULT_TYPE =
  "type Result<T = unknown> = Promise<{ data: T; error: null } | { data: null; error: { code: string; message: string } }>;";

export const RUNELAY_METHODS: Record<string, { description: string; signature: string }> = {
  search_context: {
    description:
      'Full-text search over memories and skills, best match first. folder (name or id) limits it to one memory folder; query "*" lists that whole folder.',
    signature:
      '(args: { query: string; kind?: "memory" | "skill"; folder?: string; limit?: number }): Result<{ kind: "memory" | "skill"; slug: string; name: string; description: string; snippet: string }[]>',
  },
  read_memory: {
    description: "One memory with its body, links and backlinks.",
    signature:
      "(args: { slug: string }): Result<{ slug: string; name: string; description: string; type: string; body: string; links: string[]; backlinks: string[] }>",
  },
  write_memory: {
    description: "Create or update a memory; the old content stays as a version. Link others with [[slug]] in body.",
    signature:
      '(args: { slug: string; body: string; name?: string; description?: string; type?: "user" | "feedback" | "project" | "reference"; visibility?: "shared" | "private"; folder?: string; folderId?: string | null }): Result',
  },
  import_memory: {
    description: "Up to 200 write_memory items at once; unchanged bodies are skipped, failures do not stop the rest.",
    signature:
      "(args: { items: { slug: string; body: string; name?: string; description?: string; type?: string; createdAt?: string }[] }): Result<{ created: number; updated: number; skipped: number; failed: number }>",
  },
  read_skill: {
    description: "One skill: full instructions and its extra files.",
    signature:
      "(args: { slug: string }): Result<{ slug: string; name: string; description: string; body: string; files: { path: string; size: number }[] }>",
  },
  read_skill_file: {
    description: "One extra file of a skill.",
    signature: "(args: { slug: string; path: string }): Result<{ path: string; content: string }>",
  },
  write_skill: {
    description: "Create or update a skill; body is the full SKILL.md.",
    signature:
      '(args: { slug: string; body: string; name?: string; description?: string; visibility?: "shared" | "private" }): Result',
  },
  write_skill_file: {
    description: "Create or replace one extra file of an existing skill.",
    signature: "(args: { slug: string; path: string; content: string }): Result",
  },
  read_secret: {
    description:
      "Value of a secret the user stored in the runelay dashboard, such as a test login. Works only inside execute_write and only for secrets granted to this API key; every read is logged. Use the value, never echo it back or save it anywhere.",
    signature: "(args: { name: string }): Result<{ name: string; value: string }>",
  },
  list_secrets: {
    description:
      "Names of the secrets granted to this API key, newest value change in updatedAt. Never returns values; works in plain execute. Read a value with read_secret inside execute_write.",
    signature: "(): Result<Array<{ name: string; updatedAt: string }>>",
  },
  list_connections: {
    description: "Every connected account with status and tool count.",
    signature:
      "(): Result<{ name: string; status: string; enabled: boolean; toolCount: number; error: string | null; context: { memories: string[]; skills: string[] } }[]>",
  },
};

export const CODEMODE_METHODS: Record<string, { description: string; signature: string }> = {
  search: {
    description:
      "Find methods across runelay and every connected account. The first method of an account with linked memories or skills carries a context entry: read them before using it.",
    signature:
      "(args: { query: string; limit?: number }): Result<{ path: string; description: string; context?: { source: string; memories: { slug: string; name: string; description: string }[]; skills: { slug: string; name: string; description: string }[] } }[]>",
  },
  describe: {
    description: 'TypeScript declarations for a whole namespace ("gmail") or one method ("gmail.send_email").',
    signature: "(args: { path: string }): Result<{ types: string }>",
  },
};

export const CODEMODE_SEARCH_MAX = 50;

export const READ_SECRET_TOOL = "read_secret";

export const LIST_SECRETS_TOOL = "list_secrets";

export const CODEMODE_TRACKED_TOOLS = { search: "codemode.search", describe: "codemode.describe" };

export const EXECUTE_INTRO = [
  "Run JavaScript inside runelay: the body of an async function. `return` the value you want back; only it and console.log lines reach you, so filter inside.",
  "Every method resolves to { data, error } and never throws. Chain and parallelize calls (Promise.all) in one execute.",
].join(" ");

export const EXECUTE_EXAMPLE = [
  'const { data: hits } = await runelay.search_context({ query: "deploy", kind: "memory" });',
  "const pages = await Promise.all(hits.slice(0, 2).map(({ slug }) => runelay.read_memory({ slug })));",
  "return pages.map(({ data }) => data?.body);",
].join("\n");

export const SOURCE_STATUS_LINES: Record<SourceStatus, string> = {
  ok: "connected account",
  idle: "connected account",
  needs_auth: "needs a reconnect in the runelay dashboard",
  error: "connection failing, may need a reconnect in the runelay dashboard",
};

export const NO_SOURCES_LINE = "- no account connected yet: the user connects them in the runelay dashboard";

export const CODEMODE_MESSAGES = {
  missingTool: (source: string, name: string) => `${source}.${name} não existe. Use codemode.search.`,
  missingNamespace: (path: string) => `Nenhum namespace "${path}". Use codemode.search.`,
  writeNeedsApproval: (source: string, name: string) =>
    `${source}.${name} envia, cria, altera ou apaga dados: rode esse trecho com execute_write para o usuário aprovar.`,
  secretNeedsApproval: "runelay.read_secret só funciona dentro de execute_write, para o usuário aprovar a leitura.",
  secretNeedsKey: "runelay.read_secret exige uma chave de API: segredos são liberados por chave no painel do runelay.",
  secretListNeedsKey:
    "runelay.list_secrets exige uma chave de API: segredos são liberados por chave no painel do runelay.",
  secretNotGranted: (name: string) =>
    `O segredo "${name}" não existe ou não foi liberado para esta chave. O usuário libera no painel do runelay, em Segredos.`,
};

export const EXECUTE_WRITE_INTRO =
  "Same as execute, but connector methods that send, create, change or delete data are allowed, and so is runelay.read_secret. Use it only for the step that changes something or needs a secret, after the user asked for it, so the client can ask for approval.";
