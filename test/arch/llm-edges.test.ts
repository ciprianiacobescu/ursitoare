import assert from "node:assert/strict";
import { test } from "node:test";

import { MODULES } from "./modules.ts";
import { checkGraphIntegrity, checkModuleGraph } from "./rules.ts";
import { collectImports, readSnapshot, snapshotOf } from "./sources.ts";
import type { Violation } from "./sources.ts";

const LLM_ALLOWED = [
  "core",
  "db",
  "tenancy",
  "audit",
  "gateway",
  "pdp",
  "credentials",
  "registry",
  "tools",
  "observability",
];

const ALLOWED_TEXT = LLM_ALLOWED.join(", ");

const FILES: Record<string, string> = {
  "src/llm/a.ts":
    'import type { AuditEventInput } from "../audit/index.ts";\n' +
    'import { appendAudit } from "../audit/index.ts";\n',
  "src/llm/b.ts": 'import { x } from "../grants/index.ts";\n',
  "src/llm/c.ts": 'import type { y } from "../runs/index.ts";\n',
  "src/llm/d.ts": 'import { z } from "../durable/index.ts";\n',
  "src/llm/e.ts": 'import type { w } from "../interpreter/index.ts";\n',
  "src/llm/f.ts": 'import { v } from "../authoring/index.ts";\n',
  "src/llm/g.ts": 'import { u } from "../authority/index.ts";\n',
  "src/llm/h.ts": 'import { t } from "../identity/index.ts";\n',
  "src/llm/i.ts": 'import { s } from "../audit/append.ts";\n',
};

function edge(to: string, file: string): Violation {
  return {
    code: "ARCH_MODULE_EDGE",
    file,
    line: 1,
    message: `llm may not import ${to}; allowed: ${ALLOWED_TEXT} (test/arch/modules.ts)`,
  };
}

test("C-26b1b658 the llm row lists audit, the layers above stay refused and the store uses the edge", () => {
  const llm = MODULES["llm"];
  assert.ok(llm !== undefined, "llm has a module row");
  assert.deepEqual(llm.allowed, LLM_ALLOWED);
  assert.deepEqual(checkGraphIntegrity(), []);

  const synthetic = snapshotOf(FILES);
  const violations = checkModuleGraph(synthetic);
  assert.equal(
    violations.some((violation) => violation.file === "src/llm/a.ts"),
    false,
    "a type-only and a value import of audit through its index are allowed",
  );
  assert.deepEqual(violations, [
    edge("grants", "src/llm/b.ts"),
    edge("runs", "src/llm/c.ts"),
    edge("durable", "src/llm/d.ts"),
    edge("interpreter", "src/llm/e.ts"),
    edge("authoring", "src/llm/f.ts"),
    edge("authority", "src/llm/g.ts"),
    edge("identity", "src/llm/h.ts"),
    {
      code: "ARCH_DEEP_IMPORT",
      file: "src/llm/i.ts",
      line: 1,
      message: "import audit through src/audit/index.ts",
    },
  ]);

  const real = readSnapshot();
  assert.deepEqual(checkModuleGraph(real), []);
  const providers = real.files.find((file) => file.path === "src/llm/providers.ts");
  assert.ok(providers !== undefined, "src/llm/providers.ts is in the snapshot");
  assert.ok(
    collectImports(providers).some(
      (ref) => ref.specifier === "../audit/index.ts" && ref.typeOnly === false,
    ),
    "src/llm/providers.ts imports the audit module by value",
  );
});
