const MAX_ORGANIZATION_LENGTH = 80;
const HIDDEN_CHARACTERS = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu;

export const organizationLabel = (value) => {
  if (typeof value !== "string") return null;
  const label = Array.from(value.replace(HIDDEN_CHARACTERS, " ").replace(/\s+/g, " ").trim())
    .slice(0, MAX_ORGANIZATION_LENGTH)
    .join("")
    .trim();
  return label || null;
};

const readOrganization = (body) => ({
  id: typeof body?.organizationId === "string" && body.organizationId ? body.organizationId : null,
  name: organizationLabel(body?.organizationName),
});

export const readKeyStatus = async (url, apiKey, { timeoutMs, fetch: request = fetch }) => {
  try {
    const response = await request(`${url}/v1/cli/status`, {
      headers: { authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (response.status === 401 || response.status === 403) return { status: "invalid", organization: null };
    if (!response.ok) return { status: "unreachable", organization: null };
    const body = await response.json().catch(() => null);
    return { status: "valid", organization: readOrganization(body) };
  } catch {
    return { status: "unreachable", organization: null };
  }
};

export const organizationChanged = (current, next) => {
  if (current?.status !== "valid" || next?.status !== "valid") return false;
  const before = current.organization;
  const after = next.organization;
  if (before.id && after.id) return before.id !== after.id;
  return !before.name || !after.name || before.name !== after.name;
};

export const keyApproval = ({ trustedOrigin, current, next }) => {
  const changed = organizationChanged(current, next);
  return { organizationChanged: changed, required: !trustedOrigin || changed, confirmed: false };
};

export const canStoreKey = (approval) => Boolean(approval) && (!approval.required || approval.confirmed === true);

export const createConfirmGate = ({ cooldownMs, now = Date.now }) => {
  let running = null;
  let blockedUntil = 0;
  const cancel = () => {
    blockedUntil = now() + cooldownMs;
  };
  return {
    run: (flow, { busy, cooldown }) => {
      if (running) return busy === undefined ? running : Promise.resolve(busy);
      if (now() < blockedUntil) return Promise.resolve(cooldown);
      running = Promise.resolve()
        .then(() => flow(cancel))
        .finally(() => {
          running = null;
        });
      return running;
    },
  };
};
