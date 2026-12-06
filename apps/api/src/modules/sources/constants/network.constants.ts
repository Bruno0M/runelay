export const MAX_REDIRECTS = 5;

export const AUTH_DETECTION_TIMEOUT_MS = 5000;

export const FETCH_HEADERS_TIMEOUT_MS = 30_000;

export const MAX_SPEC_BYTES = 5 * 1024 * 1024;

export const MAX_RESPONSE_BYTES = 20 * 1024 * 1024;

export const CROSS_ORIGIN_SAFE_HEADERS = new Set([
  "accept",
  "accept-language",
  "content-language",
  "content-type",
  "user-agent",
  "mcp-protocol-version",
]);

export const SPEC_FETCH_TIMEOUT_MS = 15_000;

export const MAX_REF_NODES = 10_000;

export const MAX_SPEC_REF_NODES = 250_000;
