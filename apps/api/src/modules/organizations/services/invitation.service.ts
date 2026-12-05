import { randomBytes } from "node:crypto";
import {
  type AuthUser,
  type CreateInvitationInput,
  fail,
  INVITE_PATH,
  type InvitationPreviewView,
  type InvitationView,
  type MeView,
  ok,
  type Result,
} from "@runelay/shared";
import { env } from "@/config/env";
import { findMembership } from "@/modules/auth/repositories/membership.repository";
import { requireTeamsLicense } from "@/modules/license/services/license.service";
import { MEMBER_INVITE_FORBIDDEN_MESSAGE } from "@/modules/organizations/constants/role.constants";
import { INVITATION_TTL_MS } from "@/modules/organizations/constants/team.constants";
import {
  findInviteByHash,
  insertInvite,
  revokeInvite,
} from "@/modules/organizations/repositories/invitation.repository";
import { insertMember } from "@/modules/organizations/repositories/member.repository";
import { switchOrganization } from "@/modules/organizations/services/organization.service";
import { ensurePermission } from "@/modules/organizations/services/permission.service";
import { assignableRole } from "@/modules/organizations/services/role.service";
import type { InviteLookupRow, TeamActor } from "@/modules/organizations/types/team.types";
import { hashToken } from "@/shared/crypto";

const activeInvite = (token: string): Result<InviteLookupRow> => {
  const invite = findInviteByHash(hashToken(token));
  if (invite.error) return invite;
  if (!invite.data) return fail("INVITATION_NOT_FOUND");
  return invite.data.active ? ok(invite.data) : fail("INVITATION_EXPIRED");
};

export const createInvitation = async (
  organizationId: string,
  actor: TeamActor,
  { role, label }: CreateInvitationInput,
): Promise<Result<InvitationView>> => {
  const assigned = assignableRole(
    organizationId,
    actor.userId,
    role,
    "members.invite",
    MEMBER_INVITE_FORBIDDEN_MESSAGE,
  );
  if (assigned.error) return assigned;
  const licensed = await requireTeamsLicense();
  if (licensed.error) return licensed;
  const token = randomBytes(32).toString("base64url");
  const created = insertInvite(
    {
      id: crypto.randomUUID(),
      tokenHash: hashToken(token),
      organizationId,
      role,
      createdBy: actor.userId,
      expiresAt: new Date(Date.now() + INVITATION_TTL_MS).toISOString(),
      label: label || null,
    },
    assigned.data.name,
  );
  if (created.error) return created;
  return ok({ ...created.data, link: `${env.PUBLIC_URL}${INVITE_PATH}?token=${token}` });
};

export const cancelInvitation = (organizationId: string, actor: TeamActor, id: string): Result<{ revoked: true }> => {
  const allowed = ensurePermission(organizationId, actor.userId, "members.invite", MEMBER_INVITE_FORBIDDEN_MESSAGE);
  if (allowed.error) return allowed;
  const revoked = revokeInvite(organizationId, id);
  if (revoked.error) return revoked;
  return revoked.data ? ok({ revoked: true as const }) : fail("INVITATION_NOT_FOUND");
};

export const previewInvitation = (token: string): Result<InvitationPreviewView> => {
  const invite = activeInvite(token);
  if (invite.error) return invite;
  const { organizationName, organizationLogo, role, roleName, expiresAt } = invite.data;
  return ok({ organizationName, organizationLogo, role, roleName, expiresAt });
};

export const acceptInvitation = async (headers: Headers, user: AuthUser, token: string): Promise<Result<MeView>> => {
  const invite = activeInvite(token);
  if (invite.error) return invite;
  const { organizationId, role } = invite.data;
  const membership = findMembership(user.id, organizationId);
  if (membership.error) return membership;
  if (!membership.data) {
    const added = insertMember(organizationId, user.id, role);
    if (added.error) return added;
  }
  return switchOrganization(headers, user, organizationId);
};
