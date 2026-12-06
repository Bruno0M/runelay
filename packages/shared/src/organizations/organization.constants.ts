import type { MemoryFolderColor } from "../memories/memory-folder.types";

export const INVITE_TOKEN_HEADER = "x-runelay-invite";

export const INVITE_PATH = "/invite";

export const TEAM_PERMISSIONS = [
  "members.invite",
  "members.manage",
  "roles.manage",
  "organization.settings",
  "connections.create",
  "connections.edit",
  "connections.delete",
  "connections.share",
  "connections.context",
  "memories.write",
  "memories.delete",
  "memories.pin",
  "folders.manage",
  "skills.write",
  "skills.delete",
  "apiKeys.manage",
  "secrets.manage",
] as const;

export type TeamPermission = (typeof TEAM_PERMISSIONS)[number];

export const SENSITIVE_PERMISSIONS: readonly TeamPermission[] = [
  "members.manage",
  "roles.manage",
  "organization.settings",
  "connections.delete",
  "connections.share",
  "memories.delete",
  "memories.pin",
  "skills.delete",
  "apiKeys.manage",
  "secrets.manage",
];

export const TEAM_PERMISSION_GROUPS = [
  { id: "team", permissions: ["members.invite", "members.manage", "roles.manage", "organization.settings"] },
  {
    id: "connections",
    permissions: [
      "connections.create",
      "connections.edit",
      "connections.delete",
      "connections.share",
      "connections.context",
    ],
  },
  {
    id: "context",
    permissions: [
      "memories.write",
      "memories.delete",
      "memories.pin",
      "folders.manage",
      "skills.write",
      "skills.delete",
    ],
  },
  { id: "access", permissions: ["apiKeys.manage", "secrets.manage"] },
] as const satisfies readonly { id: string; permissions: readonly TeamPermission[] }[];

export const BUILT_IN_ROLES = ["owner", "admin", "member"] as const;

export type BuiltInRole = (typeof BUILT_IN_ROLES)[number];

export const BUILT_IN_ROLE_PERMISSIONS: Record<BuiltInRole, readonly TeamPermission[]> = {
  owner: TEAM_PERMISSIONS,
  admin: TEAM_PERMISSIONS,
  member: [
    "connections.create",
    "connections.edit",
    "connections.context",
    "memories.write",
    "folders.manage",
    "skills.write",
  ],
};

export const ROLE_ICONS = [
  "shield",
  "crown",
  "star",
  "user",
  "users",
  "code",
  "briefcase",
  "rocket",
  "brain",
  "key",
  "wrench",
  "megaphone",
  "chart",
  "palette",
  "headset",
  "eye",
  "lightning",
  "globe",
  "book",
  "heart",
] as const;

export type RoleIcon = (typeof ROLE_ICONS)[number];

export const DEFAULT_ROLE_ICON: RoleIcon = "shield";

export const DEFAULT_ROLE_COLOR: MemoryFolderColor = "blue";

export const BUILT_IN_ROLE_APPEARANCE: Record<BuiltInRole, { icon: RoleIcon; color: MemoryFolderColor }> = {
  owner: { icon: "crown", color: "yellow" },
  admin: { icon: "shield", color: "purple" },
  member: { icon: "user", color: "gray" },
};

export const DEFAULT_ROLE: BuiltInRole = "member";

export const OWNER_ROLE: BuiltInRole = "owner";

export const ROLE_NAME_MAX = 40;

export const INVITATION_LABEL_MAX = 120;

export const TEAM_ENTRY_STATUSES = ["all", "member", "invited"] as const;

export const isBuiltInRole = (id: string): id is BuiltInRole => (BUILT_IN_ROLES as readonly string[]).includes(id);
