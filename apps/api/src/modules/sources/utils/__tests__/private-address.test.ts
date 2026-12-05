import { expect, test } from "bun:test";
import { isPrivateAddress, resolvePublicAddress, resolvesToPrivateAddress } from "../private-address";

test("blocks private, loopback, link-local and tailnet ranges", () => {
  for (const ip of [
    "10.1.2.3",
    "172.31.255.1",
    "192.168.0.10",
    "100.66.98.115",
    "127.0.0.1",
    "169.254.169.254",
    "::1",
    "fd00::1",
    "::ffff:10.0.0.1",
    "::",
    "::1:0:0:1",
    "FE80::1",
    "0.1.2.3",
  ]) {
    expect(isPrivateAddress(ip)).toBe(true);
  }
});

test("allows public addresses", () => {
  for (const ip of ["8.8.8.8", "172.32.0.1", "2606:4700::1", "::ffff:8.8.8.8"]) {
    expect(isPrivateAddress(ip)).toBe(false);
  }
});

test("treats local hostnames and private literals as private without dns", async () => {
  for (const host of ["localhost", "app.localhost", "db.internal", "[::1]", "10.0.0.1"]) {
    expect(await resolvesToPrivateAddress(host)).toBe(true);
  }
  expect(await resolvesToPrivateAddress("8.8.8.8")).toBe(false);
});

test("resolves hostnames and checks every address", async () => {
  expect(await resolvesToPrivateAddress("localhost.")).toBe(true);
  expect(await resolvesToPrivateAddress("runelay-test.invalid")).toBe(false);
});

test("blocks ipv4 hidden inside ipv6 forms and the remaining special ranges", () => {
  for (const ip of [
    "::ffff:a9fe:a9fe",
    "::ffff:7f00:1",
    "::ffff:0:7f00:1",
    "::7f00:1",
    "64:ff9b::a9fe:a9fe",
    "64:ff9b:1::1",
    "2002:a9fe:a9fe::1",
    "2001::1",
    "fec0::1",
    "ff02::1",
    "fd00:ec2::254",
    "192.0.0.170",
    "198.18.0.1",
    "224.0.0.1",
    "255.255.255.255",
    "not-an-ip",
  ]) {
    expect(isPrivateAddress(ip)).toBe(true);
  }
  for (const ip of ["::ffff:808:808", "64:ff9b::808:808", "2002:808:808::1"]) {
    expect(isPrivateAddress(ip)).toBe(false);
  }
});

test("resolves a public address to pin and refuses private ones", async () => {
  expect(await resolvePublicAddress("[::ffff:a9fe:a9fe]")).toBeNull();
  expect(await resolvePublicAddress("metadata.google.internal")).toBeNull();
  expect(await resolvePublicAddress("localhost.")).toBeNull();
  expect(await resolvePublicAddress("runelay-test.invalid")).toBeNull();
  expect(await resolvePublicAddress("8.8.8.8")).toEqual({ address: "8.8.8.8", family: 4 });
});
