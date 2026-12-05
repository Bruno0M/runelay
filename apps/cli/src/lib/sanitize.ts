import { stripVTControlCharacters } from "node:util";

const isControl = (code: number) => code < 0x20 || (code >= 0x7f && code < 0xa0);

const isLoneSurrogate = (text: string, index: number) => {
  const code = text.charCodeAt(index);
  if (code >= 0xd800 && code <= 0xdbff) {
    const next = text.charCodeAt(index + 1);
    return !(next >= 0xdc00 && next <= 0xdfff);
  }
  if (code >= 0xdc00 && code <= 0xdfff) {
    const previous = text.charCodeAt(index - 1);
    return !(previous >= 0xd800 && previous <= 0xdbff);
  }
  return false;
};

const replaceControls = (text: string, keep: string) =>
  Array.from(text, (char) => (isControl(char.charCodeAt(0)) && !keep.includes(char) ? " " : char)).join("");

export const terminalText = (value: unknown, max = 500) =>
  replaceControls(stripVTControlCharacters(String(value ?? "")), "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);

export const BRIEF_MAX_CHARS = 20_000;

export const BRIEF_LINE_MAX_CHARS = 600;

export const briefText = (markdown: string, max = BRIEF_MAX_CHARS) =>
  replaceControls(stripVTControlCharacters(markdown.replace(/\r\n?/g, "\n")), "\n\t")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<!--|-->/g, "")
    .split("\n")
    .map((line) => line.trimEnd().slice(0, BRIEF_LINE_MAX_CHARS))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, max);

export const tomlString = (value: string) => {
  let escaped = "";
  for (let index = 0; index < value.length; index += 1) {
    const char = value.charAt(index);
    const code = value.charCodeAt(index);
    if (isLoneSurrogate(value, index)) continue;
    if (char === '"' || char === "\\") escaped += `\\${char}`;
    else if (isControl(code)) escaped += `\\u${code.toString(16).padStart(4, "0")}`;
    else escaped += char;
  }
  return `"${escaped}"`;
};
