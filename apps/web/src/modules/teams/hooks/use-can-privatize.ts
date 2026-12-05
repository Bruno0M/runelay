import type { TeamPermission } from "@runelay/shared";
import { useCan } from "./use-can";

export type PrivatizeArea = "sources" | "memories" | "skills";

const PRIVATIZE_PERMISSION: Record<PrivatizeArea, TeamPermission> = {
  sources: "connections.share",
  memories: "memories.delete",
  skills: "skills.delete",
};

export const useCanPrivatize = (area: PrivatizeArea) => useCan(PRIVATIZE_PERMISSION[area]);
