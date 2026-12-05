import { randomBytes, timingSafeEqual } from "node:crypto";
import { fail, type Result } from "@runelay/shared";
import { OAUTH_LOGIN_TTL_MS } from "@/modules/oauth/constants/oauth.constants";
import { decodeOAuthState } from "@/modules/oauth/utils/oauth-broker";
import { findSource, updateOAuth } from "@/modules/sources/repositories/source.repository";
import type { SourceKey } from "@/modules/sources/types/source.types";

const LOGIN_REJECTED = "Este login expirou ou foi iniciado em outra sessão. Conecte de novo.";

export const issueLoginState = (key: SourceKey, userId: string | null, now = Date.now()) => {
  const nonce = randomBytes(24).toString("base64url");
  updateOAuth(key, { login: { nonce, userId, expiresAt: now + OAUTH_LOGIN_TTL_MS } });
  return `${key.name}.${nonce}`;
};

export const parseLoginState = (state: string) => {
  const inner = decodeOAuthState(state);
  const dot = inner.lastIndexOf(".");
  return dot < 1 ? { name: inner, nonce: "" } : { name: inner.slice(0, dot), nonce: inner.slice(dot + 1) };
};

const sameNonce = (expected: string, received: string) => {
  const left = Buffer.from(expected);
  const right = Buffer.from(received);
  return left.length === right.length && timingSafeEqual(left, right);
};

export const consumeLoginState = (
  key: SourceKey,
  nonce: string,
  userId: string | null,
  now = Date.now(),
): Result<null> => {
  const source = findSource(key);
  if (source.error) return source;
  const login = source.data.oauth.login;
  const valid =
    Boolean(login && nonce && userId) &&
    login?.userId === userId &&
    (login?.expiresAt ?? 0) > now &&
    sameNonce(login?.nonce ?? "", nonce);
  if (!valid) return fail("OAUTH_FAILED", LOGIN_REJECTED);
  return updateOAuth(key, { login: undefined });
};
