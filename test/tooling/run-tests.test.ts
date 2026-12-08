import assert from "node:assert/strict";
import { test } from "node:test";

// @ts-expect-error -- an owner .mjs tool without type declarations
import { SUITE, testArgs } from "../../tools/run-tests.mjs";

const args = testArgs as (argv: string[]) => string[];
const suite = SUITE as string[];

test("no argument runs the whole suite", () => {
  assert.deepEqual(suite, ["src/**/*.test.ts", "test/**/*.test.ts", "web/src/**/*.test.ts"]);
  assert.deepEqual(args([]).slice(-3), suite);
});

test("file arguments replace the suite", () => {
  const got = args(["src/a.test.ts", "test/b.test.ts"]);
  assert.deepEqual(got.slice(-2), ["src/a.test.ts", "test/b.test.ts"]);
  assert.ok(!got.some((arg) => suite.includes(arg)));
});

test("an option or a bare separator alone never narrows the run", () => {
  assert.deepEqual(args(["--", "--test-only"]).slice(-4), ["--test-only", ...suite]);
});

test("every run keeps the reporter and the global setup", () => {
  for (const argv of [[], ["src/a.test.ts"]]) {
    const got = args(argv);
    assert.ok(got.includes("--test-reporter=./tools/node-test-junit.mjs"));
    assert.ok(got.includes("--test-reporter-destination=.l4-out/junit.xml"));
    assert.ok(got.includes("--test-global-setup=test/support/global-setup.ts"));
  }
});
