import { chmodSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

export const PRIVATE_FILE_MODE = 0o600;

export const writePrivateFile = (file: string, content: string) => {
  const directory = dirname(file);
  if (!existsSync(directory)) mkdirSync(directory, { recursive: true, mode: 0o700 });
  writeFileSync(file, content, { mode: PRIVATE_FILE_MODE });
  if (process.platform !== "win32") chmodSync(file, PRIVATE_FILE_MODE);
};
