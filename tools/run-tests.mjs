// Gate tooling (owner file; `tools/**` is a forbidden path for L4 implementers).
//
// `pnpm run test` runs the whole suite. `pnpm run test <file>...` runs only those files, with the same global setup,
// reporters and test ids: an implementer's quick check, and L4's targeted red check (`gates.test.targeted`). An
// argument that starts with "-" goes to `node --test` as it is and does not narrow the run.
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import process from "node:process";
import { pathToFileURL } from "node:url";

export const SUITE = ["src/**/*.test.ts", "test/**/*.test.ts", "web/src/**/*.test.ts"];

export function testArgs(argv) {
  const options = argv.filter((arg) => arg.startsWith("-") && arg !== "--");
  const files = argv.filter((arg) => !arg.startsWith("-"));
  return [
    "--test",
    "--test-timeout=120000",
    "--test-global-setup=test/support/global-setup.ts",
    "--test-reporter=spec",
    "--test-reporter-destination=stdout",
    "--test-reporter=./tools/node-test-junit.mjs",
    "--test-reporter-destination=.l4-out/junit.xml",
    ...options,
    ...(files.length > 0 ? files : SUITE),
  ];
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  mkdirSync(".l4-out", { recursive: true });
  const child = spawn(process.execPath, testArgs(process.argv.slice(2)), { stdio: "inherit" });
  for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal));
  child.on("error", () => process.exit(1));
  child.on("exit", (code) => process.exit(code ?? 1));
}
