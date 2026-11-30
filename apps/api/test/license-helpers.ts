const pair = (await crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"])) as unknown as CryptoKeyPair;

export const TEST_LICENSE_PUBLIC_KEY = Buffer.from(await crypto.subtle.exportKey("raw", pair.publicKey)).toString(
  "base64",
);

export const TEST_LICENSE_EMAIL = "buyer@runelay.test";

export const licensePayload = (overrides: Record<string, unknown> = {}) =>
  JSON.stringify({
    v: 1,
    id: "7f3c1a52-0b8e-4c55-9d0e-2f6a1b9c4e11",
    email: TEST_LICENSE_EMAIL,
    product: "runelay",
    issued: "2026-11-29T19:00:00Z",
    ...overrides,
  });

export const signLicense = async (payload = licensePayload()) => {
  const bytes = new TextEncoder().encode(payload);
  const signature = await crypto.subtle.sign({ name: "Ed25519" }, pair.privateKey, bytes);
  return `RUNELAY-${Buffer.from(bytes).toString("base64url")}.${Buffer.from(signature).toString("base64url")}`;
};
