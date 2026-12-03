// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import { fileURLToPath } from "node:url";

export async function recordMain(
  _argv: readonly string[],
  _env: Readonly<Record<string, string | undefined>>,
  _io: { stdout(t: string): void; stderr(t: string): void },
): Promise<number> {
  throw new Error("not implemented");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exitCode = await recordMain(process.argv.slice(2), process.env, {
    stdout: (text) => process.stdout.write(text),
    stderr: (text) => process.stderr.write(text),
  });
}
