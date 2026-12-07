import assert from "node:assert/strict";
import { test } from "node:test";

import { checkEgressSites } from "../../test/arch/egress-sites.ts";
import { checkModuleGraph, checkNetwork } from "../../test/arch/rules.ts";
import {
  collectImports,
  isTestFile,
  readSnapshot,
  resolveSpecifier,
} from "../../test/arch/sources.ts";
import type { Violation } from "../../test/arch/sources.ts";

const GATEWAY_INDEX = "src/gateway/index.ts";
const THREE = ["src/credentials/vault-call.ts", "src/main.ts", "src/runtimes/invoke/request.ts"];
const FOUR = [...THREE, "src/tools/mcp/discover.ts"];
const FIVE = [...THREE, "src/llm/egress.ts", "src/tools/mcp/discover.ts"];

function importedMessage(file: string): string {
  return `${file} imports the gateway; add it to the egress-site inventory in test/arch/egress-sites.test.ts with the policy check it follows`;
}

function egressViolation(file: string, line: number): Violation {
  return { code: "ARCH_EGRESS_SITE", file, line, message: importedMessage(file) };
}

function gatewayImporters(): string[] {
  return readSnapshot()
    .files.filter((file) => file.path.startsWith("src/llm/") && !isTestFile(file.path))
    .filter((file) =>
      collectImports(file).some(
        (ref) =>
          !ref.typeOnly &&
          ref.specifier !== null &&
          resolveSpecifier(file.path, ref.specifier) === GATEWAY_INDEX,
      ),
    )
    .map((file) => file.path);
}

test("C-01501532 src/llm/egress.ts is the one egress site of llm", () => {
  const snap = readSnapshot();

  assert.deepEqual(checkEgressSites(snap, FIVE), []);

  const four = checkEgressSites(snap, FOUR);
  assert.deepEqual(four, [egressViolation("src/llm/egress.ts", four[0]?.line ?? 0)]);
  assert.ok(four[0]?.message.endsWith("with the policy check it follows"));

  const three = checkEgressSites(snap, THREE).filter((v) => v.file.startsWith("src/tools/"));
  assert.deepEqual(three, [egressViolation("src/tools/mcp/discover.ts", three[0]?.line ?? 0)]);

  assert.deepEqual(gatewayImporters(), ["src/llm/egress.ts"]);

  assert.deepEqual(
    checkNetwork(snap).filter((v) => v.file.startsWith("src/llm/")),
    [],
  );
  assert.deepEqual(
    checkModuleGraph(snap).filter((v) => v.file.startsWith("src/llm/")),
    [],
  );
});
