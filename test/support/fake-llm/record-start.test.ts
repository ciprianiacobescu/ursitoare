import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { recordMain } from "./record.ts";

const FOLDER = fileURLToPath(new URL("./", import.meta.url));
const RECORD_PATH = fileURLToPath(new URL("./record.ts", import.meta.url));
const ENTRY_GUARD = "process.argv[1] === fileURLToPath(import.meta.url)";
const KEY = "k-" + "rec-" + "6d2f41a7";

const FILES = [
  "index.ts",
  "server.ts",
  "contract.ts",
  "cassette.ts",
  "transcripts.ts",
  "events.ts",
  "record.ts",
] as const;

interface RunResult {
  code: number;
  stdout: string;
  stderr: string;
}

interface Case {
  label: string;
  argv: readonly string[];
  env: Readonly<Record<string, string | undefined>>;
  stderr: string;
}

async function recordOutcome(
  argv: readonly string[],
  env: Readonly<Record<string, string | undefined>>,
): Promise<RunResult> {
  let stdout = "";
  let stderr = "";
  const code = await recordMain(argv, env, {
    stdout: (text) => {
      stdout += text;
    },
    stderr: (text) => {
      stderr += text;
    },
  });
  return { code, stdout, stderr };
}

function envProblems(files: Readonly<Record<string, string>>): string[] {
  const problems: string[] = [];
  for (const name of Object.keys(files).sort()) {
    const text = files[name] ?? "";
    if (name === "record.ts") {
      const lines = text.split("\n");
      const reads = lines.filter((line) => line.includes("process.env"));
      const entryLine = reads.find((line) =>
        line.includes("recordMain(process.argv.slice(2), process.env,"),
      );
      if (reads.length !== 1 || entryLine === undefined) {
        problems.push(`${name}: process.env`);
      }
    } else if (text.includes("process.env")) {
      problems.push(`${name}: process.env`);
    }
    if (text.includes("API_KEY")) {
      problems.push(`${name}: API_KEY`);
    }
  }
  return problems;
}

function sourceOf(name: string): string {
  return readFileSync(join(FOLDER, name), "utf8");
}

function allSources(): Record<string, string> {
  const files: Record<string, string> = {};
  for (const name of FILES) {
    files[name] = sourceOf(name);
  }
  return files;
}

async function startServer(): Promise<{
  origin: string;
  requests: number;
  close: () => Promise<void>;
}> {
  const state = { requests: 0 };
  const server = http.createServer((request, response) => {
    state.requests += 1;
    request.resume();
    response.writeHead(200, { "content-type": "text/plain" });
    response.end("ok");
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolve());
  });
  const address = server.address();
  assert.ok(address !== null && typeof address !== "string", "the server listens on a port");
  return {
    origin: `http://127.0.0.1:${address.port}`,
    get requests() {
      return state.requests;
    },
    close: async () => {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}

test("C-9ae44e20 R1 bad argv prints the usage line once and exits 64", async () => {
  const cases: readonly (readonly string[])[] = [
    [],
    ["openai_chat"],
    ["nope", "x"],
    ["openai_chat", "Bad Name"],
    ["openai_chat", "a", "b"],
  ];
  await assert.doesNotReject(async () => {
    for (const argv of cases) {
      const result = await recordOutcome(argv, {});
      assert.deepEqual(
        result,
        { code: 64, stdout: "", stderr: "usage: record.ts <shape> <name>\n" },
        `argv ${JSON.stringify(argv)}`,
      );
    }
  });
});

test("C-9ae44e20 R2 a missing key origin or model refuses with its line and sends nothing", async () => {
  const dir = mkdtempSync(join(tmpdir(), "record-start-"));
  try {
    const keyPath = join(dir, "key");
    const blankPath = join(dir, "blank");
    const missingPath = join(dir, "missing");
    writeFileSync(keyPath, `${KEY}\n`);
    writeFileSync(blankPath, " \n");

    const server = await startServer();
    try {
      const cases: readonly Case[] = [
        {
          label: "no key file",
          argv: ["openai_chat", "hello"],
          env: {},
          stderr: "record: no key\n",
        },
        {
          label: "missing key file",
          argv: ["openai_chat", "hello"],
          env: { RECORD_KEY_FILE: missingPath },
          stderr: "record: no key\n",
        },
        {
          label: "blank key file",
          argv: ["openai_chat", "hello"],
          env: { RECORD_KEY_FILE: blankPath },
          stderr: "record: no key\n",
        },
        {
          label: "no origin",
          argv: ["openai_chat", "hello"],
          env: { RECORD_KEY_FILE: keyPath },
          stderr: "record: no origin\n",
        },
        {
          label: "origin without http",
          argv: ["openai_chat", "hello"],
          env: { RECORD_KEY_FILE: keyPath, RECORD_ORIGIN: "ftp://x" },
          stderr: "record: no origin\n",
        },
        {
          label: "no model",
          argv: ["openai_chat", "hello"],
          env: { RECORD_KEY_FILE: keyPath, RECORD_ORIGIN: server.origin },
          stderr: "record: no model\n",
        },
      ];

      await assert.doesNotReject(async () => {
        for (const item of cases) {
          const result = await recordOutcome(item.argv, item.env);
          assert.deepEqual(
            result,
            { code: 64, stdout: "", stderr: item.stderr },
            item.label,
          );
        }
      });
      assert.equal(server.requests, 0, "the loopback server holds no request");
    } finally {
      await server.close();
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("C-9ae44e20 R3 the spawned entry exits 64 with the usage line and with no key", () => {
  const usage = spawnSync(process.execPath, [RECORD_PATH], {
    encoding: "utf8",
    env: {},
    timeout: 60000,
  });
  assert.equal(usage.status, 64, `the entry exits 64\n${usage.stderr}`);
  assert.equal(usage.stderr, "usage: record.ts <shape> <name>\n");
  assert.equal(usage.stdout, "");

  const noKey = spawnSync(process.execPath, [RECORD_PATH, "anthropic_messages", "hello"], {
    encoding: "utf8",
    env: {},
    timeout: 60000,
  });
  assert.equal(noKey.status, 64, `the entry exits 64 on a missing key\n${noKey.stderr}`);
  assert.equal(noKey.stderr, "record: no key\n");
  assert.equal(noKey.stdout, "");

  const source = sourceOf("record.ts");
  assert.equal(
    source.split(ENTRY_GUARD).length - 1,
    1,
    "record.ts holds the entry block once",
  );
});

test("C-ede0c325 N1 the fake files hold no environment read or API_KEY", () => {
  assert.deepEqual(envProblems(allSources()), []);
});

test("C-ede0c325 N2 the scan names a process env read and an API_KEY", () => {
  const files = allSources();
  const cassetteText = `${files["cassette.ts"] ?? ""}\nconst k = process.env.ANTHROPIC_API_KEY;\n`;
  const recordText = `${files["record.ts"] ?? ""}\nconst z = process.env.HOME;\n`;

  assert.deepEqual(envProblems({ ...files, "cassette.ts": cassetteText }), [
    "cassette.ts: process.env",
    "cassette.ts: API_KEY",
  ]);
  assert.deepEqual(envProblems({ ...files, "record.ts": recordText }), [
    "record.ts: process.env",
  ]);
});
