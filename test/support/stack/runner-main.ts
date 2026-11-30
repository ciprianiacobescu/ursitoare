import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

import { stackForwards, startForwarders } from "./forward.ts";
import type { ForwardRule } from "./forward.ts";

function runChild(argv: readonly string[]): Promise<number> {
  return new Promise<number>((resolve) => {
    const [command, ...args] = argv;
    if (command === undefined) {
      resolve(64);
      return;
    }
    let settled = false;
    const settle = (code: number): void => {
      if (!settled) {
        settled = true;
        resolve(code);
      }
    };
    const child = spawn(command, args, { stdio: "inherit" });
    child.on("error", () => {
      settle(127);
    });
    child.on("exit", (code) => {
      settle(code ?? 1);
    });
  });
}

export async function runnerMain(
  argv: readonly string[],
  opts?: { forwards?: readonly ForwardRule[] },
): Promise<number> {
  if (argv.length === 0) {
    return 64;
  }

  const forwards = opts?.forwards ?? stackForwards();
  let forwarders: { ports: readonly number[]; close(): Promise<void> };
  try {
    forwarders = await startForwarders(forwards);
  } catch {
    return 127;
  }

  try {
    return await runChild(argv);
  } finally {
    await forwarders.close();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exitCode = await runnerMain(process.argv.slice(2));
}
