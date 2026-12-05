import type { TeamPermission } from "@runelay/shared";
import { useQuery } from "@tanstack/react-query";
import { meQuery } from "@/modules/auth/api/session.api";

const NONE: readonly TeamPermission[] = [];

export const usePermissions = () => {
  const { data: me } = useQuery(meQuery);
  return me?.organization.permissions ?? NONE;
};

export const useCan = (permission: TeamPermission) => usePermissions().includes(permission);
