import { fail, ok, type Result } from "@runelay/shared";
import { listSourceTools } from "@/modules/connectors/services/connection.service";
import type { Tool } from "@/modules/connectors/types/connector.types";
import { CODEMODE_MESSAGES } from "@/modules/gateway/constants/codemode.constants";
import { EXECUTE_LIMITS } from "@/modules/gateway/constants/sandbox.constants";
import { runInSandbox } from "@/modules/gateway/sandbox/run-in-sandbox";
import { codemodeNamespace, connectorSources } from "@/modules/gateway/services/codemode.service";
import { runelayNamespace } from "@/modules/gateway/services/runelay-namespace";
import { callTrackedTool } from "@/modules/gateway/services/tool-call.service";
import type { ExecuteOutput, GatewayCaller, LazyToolSet, ToolNamespace } from "@/modules/gateway/types/gateway.types";
import { toIdentifier } from "@/modules/gateway/utils/schema-to-typescript";
import { listSources } from "@/modules/sources/repositories/source.repository";

export const runCode = async (caller: GatewayCaller, code: string): Promise<Result<ExecuteOutput>> => {
  const { organizationId, viewerId } = caller;
  const listed = listSources(organizationId, viewerId);
  if (listed.error) return listed;
  const sources = connectorSources(listed.data);
  const loaded = new Map<string, Promise<Result<Tool[]>>>();
  const toolsOf = (name: string) => {
    const tools = loaded.get(name) ?? listSourceTools({ organizationId, name });
    loaded.set(name, tools);
    return tools;
  };

  const connector =
    (source: string): LazyToolSet =>
    async (name) => {
      const tools = await toolsOf(source);
      if (tools.error) return tools;
      const tool =
        tools.data.find((candidate) => candidate.name === name) ??
        tools.data.find((candidate) => toIdentifier(candidate.name) === name);
      return tool
        ? ok((args = {}) => callTrackedTool(caller, tool, args))
        : fail("TOOL_NOT_FOUND", CODEMODE_MESSAGES.missingTool(source, name));
    };

  const namespace: ToolNamespace = {
    runelay: runelayNamespace(caller),
    codemode: codemodeNamespace(caller, { sources, toolsOf }),
    ...Object.fromEntries(sources.map(({ name }) => [name, connector(name)])),
  };

  return runInSandbox(code, namespace, EXECUTE_LIMITS);
};
