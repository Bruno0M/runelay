import { expect, test } from "bun:test";
import { RATE_LIMIT_MAX_KEYS } from "@/shared/constants/edge.constants";
import { consumeRateLimit, trackedRateLimitKeys } from "../rate-limit.service";

test("blocks after the limit inside the window and frees it after a minute", () => {
  const start = 1_000_000;
  expect(consumeRateLimit("k", 2, start).allowed).toBe(true);
  expect(consumeRateLimit("k", 2, start + 10).allowed).toBe(true);
  const blocked = consumeRateLimit("k", 2, start + 20);
  expect(blocked.allowed).toBe(false);
  expect(blocked.retryAfter).toBe(60);
  expect(consumeRateLimit("k", 2, start + 60_001).allowed).toBe(true);
});

test("forgets keys whose window has passed", () => {
  const start = Date.now() + 10 * 60_000;
  consumeRateLimit("stale-a", 5, start);
  consumeRateLimit("stale-b", 5, start);
  consumeRateLimit("fresh", 5, start + 61_000);
  expect(trackedRateLimitKeys()).toBe(1);
});

test("caps the number of tracked keys", () => {
  const start = Date.now() + 20 * 60_000;
  for (let index = 0; index <= RATE_LIMIT_MAX_KEYS; index += 1) consumeRateLimit(`flood-${index}`, 5, start);
  expect(trackedRateLimitKeys()).toBeLessThanOrEqual(RATE_LIMIT_MAX_KEYS);
  consumeRateLimit("after-flood", 5, start + 61_000);
  expect(trackedRateLimitKeys()).toBe(1);
});
