if (process.argv[2] === "cli") {
  process.argv.splice(2, 1);
  await import("../../apps/cli/src/index.ts");
} else {
  await import("../../apps/api/src/index.ts");
}
