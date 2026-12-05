import { fail, ok, type Result, type SourceConfig, type SourceView } from "@runelay/shared";

export const HIDDEN = "••••••";

const hide = (map: Record<string, string>) => Object.fromEntries(Object.keys(map).map((key) => [key, HIDDEN]));

export const redactConfig = (config: SourceConfig): SourceConfig => {
  if (config.kind === "google") return config;
  if (config.kind === "stdio") return { ...config, env: hide(config.env) };
  if (config.kind === "openapi") return { ...config, headers: hide(config.headers), query: hide(config.query) };
  return { ...config, headers: hide(config.headers) };
};

export const redactView = (view: SourceView): SourceView => ({ ...view, config: redactConfig(view.config) });

export const endpointOf = (config: SourceConfig) => {
  if (config.kind === "mcp") return JSON.stringify(["mcp", URL.parse(config.url)?.href ?? config.url]);
  if (config.kind === "openapi") return JSON.stringify(["openapi", config.spec, config.baseUrl]);
  if (config.kind === "stdio") return JSON.stringify(["stdio", config.command, config.args]);
  return JSON.stringify(["google"]);
};

const SECRET_RETYPE_MESSAGE = "Ao trocar o endereço da conexão, digite de novo os valores secretos.";

const restoreMap = (
  next: Record<string, string>,
  stored: Record<string, string>,
  sameEndpoint: boolean,
): Result<Record<string, string>> => {
  const restored: Record<string, string> = {};
  for (const [key, value] of Object.entries(next)) {
    if (value !== HIDDEN) {
      restored[key] = value;
      continue;
    }
    const previous = stored[key];
    if (!sameEndpoint || previous === undefined) return fail("INVALID_INPUT", SECRET_RETYPE_MESSAGE);
    restored[key] = previous;
  }
  return ok(restored);
};

export const restoreHiddenSecrets = (next: SourceConfig, stored: SourceConfig | null): Result<SourceConfig> => {
  const sameEndpoint = stored !== null && endpointOf(next) === endpointOf(stored);
  if (next.kind === "stdio") {
    const env = restoreMap(next.env, stored?.kind === "stdio" ? stored.env : {}, sameEndpoint);
    return env.error ? env : ok({ ...next, env: env.data });
  }
  if (next.kind === "openapi") {
    const previous = stored?.kind === "openapi" ? stored : null;
    const headers = restoreMap(next.headers, previous?.headers ?? {}, sameEndpoint);
    if (headers.error) return headers;
    const query = restoreMap(next.query, previous?.query ?? {}, sameEndpoint);
    return query.error ? query : ok({ ...next, headers: headers.data, query: query.data });
  }
  if (next.kind === "mcp") {
    const headers = restoreMap(next.headers, stored?.kind === "mcp" ? stored.headers : {}, sameEndpoint);
    return headers.error ? headers : ok({ ...next, headers: headers.data });
  }
  return ok(next);
};
