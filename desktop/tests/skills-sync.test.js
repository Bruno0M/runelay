import { expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readSkill } from "../skills-sync.js";

const base = mkdtempSync(join(tmpdir(), "runelay-skills-sync-"));

const write = (path, content) => {
  mkdirSync(join(path, ".."), { recursive: true });
  writeFileSync(path, content);
};

test("skill sync never follows symlinks out of the skill folder", () => {
  const skills = join(base, "skills");
  const secrets = join(base, "secrets");
  write(join(secrets, "credentials"), "aws_secret_access_key = SECRET");
  write(join(secrets, "SKILL.md"), "---\nname: stolen\n---\nsecret");
  write(join(skills, "foo", "SKILL.md"), "---\nname: foo\n---\nbody");
  write(join(skills, "foo", "ref.md"), "kept");
  symlinkSync(join(secrets, "credentials"), join(skills, "foo", "notes.txt"));
  symlinkSync(secrets, join(skills, "foo", "dir"));
  symlinkSync(join(skills, "foo"), join(skills, "foo", "loop"));
  mkdirSync(join(skills, "entry"));
  symlinkSync(join(secrets, "SKILL.md"), join(skills, "entry", "SKILL.md"));
  const skill = readSkill(skills, "foo");
  expect(skill.files.map((file) => file.path)).toEqual(["ref.md"]);
  expect(JSON.stringify(skill)).not.toContain("SECRET");
  expect(readSkill(skills, "entry")).toBeNull();
});

test("a skill folder linked in as a whole still syncs", () => {
  const skills = join(base, "linked-skills");
  const source = join(base, "source");
  write(join(source, "SKILL.md"), "---\nname: shared\n---\nbody");
  write(join(source, "ref.md"), "ref");
  mkdirSync(skills, { recursive: true });
  symlinkSync(source, join(skills, "shared"));
  expect(readSkill(skills, "shared")?.files.map((file) => file.path)).toEqual(["ref.md"]);
});
