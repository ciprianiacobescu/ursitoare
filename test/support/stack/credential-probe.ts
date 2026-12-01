// The credential probe: the engine writes through the real vault (change add-stack-conformance).

import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";

import { fixtureSurface } from "../tool-surface.ts";
import type { Env, MainIo } from "./conformance.ts";
import { redactDetail } from "./contracts.ts";
import { signInThroughKeycloak } from "./keycloak-login.ts";
import { readUsers } from "./project.ts";
import type { OverlayUser } from "./project.ts";

export interface CredentialProbeResult {
  serverStatus: number;
  credentialStatus: number;
  keyVersion: number | null;
}

const TOOL_SERVER_ID = "d16probe";
const TOOL_ORIGIN = "https://tools.fake.test";
const HEADER_NAME = "x-fake-tools-key";
const ENGINE_ORIGIN = "http://127.0.0.1:8080";
const STACK_DIR_DEFAULT = "/run/stack-e2e";

function keyVersionOf(body: unknown): number | null {
  if (typeof body !== "object" || body === null) return null;
  const value = (body as Record<string, unknown>)["keyVersion"];
  return typeof value === "number" && Number.isInteger(value) ? value : null;
}

export async function credentialProbe(opts: {
  engineOrigin: string;
  user: OverlayUser;
  signIn?: typeof signInThroughKeycloak;
}): Promise<CredentialProbeResult> {
  const signIn = opts.signIn ?? signInThroughKeycloak;
  const session = await signIn({
    engineOrigin: opts.engineOrigin,
    username: opts.user.username,
    password: opts.user.password,
  });
  const server = await session.request("POST", "/api/v1/tool-servers", {
    id: TOOL_SERVER_ID,
    adapter: "fixture",
    origin: TOOL_ORIGIN,
    local: false,
    surface: fixtureSurface(["erp.lookup_vendor@1"]),
  });
  const credential = await session.request("POST", "/api/v1/credentials", {
    toolServerId: TOOL_SERVER_ID,
    authScheme: "API_KEY_HEADER",
    headerName: HEADER_NAME,
    value: randomBytes(16).toString("hex"),
  });
  return {
    serverStatus: server.status,
    credentialStatus: credential.status,
    keyVersion: credential.status === 201 ? keyVersionOf(credential.body) : null,
  };
}

export function credentialProblems(result: CredentialProbeResult): string[] {
  const problems: string[] = [];
  if (result.serverStatus !== 201 && result.serverStatus !== 409) {
    problems.push(`tool-servers answered ${result.serverStatus}`);
  }
  if (result.credentialStatus !== 201) {
    problems.push(`credentials answered ${result.credentialStatus}`);
  }
  if (result.keyVersion !== null && result.keyVersion !== 1) {
    problems.push(`key version ${result.keyVersion}, not 1`);
  }
  return problems;
}

export async function credentialProbeMain(
  _argv: readonly string[],
  io: MainIo,
  opts?: { env?: Env; probe?: typeof credentialProbe },
): Promise<number> {
  const env = opts?.env ?? process.env;
  const probe = opts?.probe ?? credentialProbe;
  const stack = env["STACK_DIR"] ?? STACK_DIR_DEFAULT;
  let user: OverlayUser;
  try {
    const carol = readUsers(stack)["carol"];
    if (carol === undefined) throw new Error("no carol");
    user = carol;
  } catch {
    io.stderr("d16: the state directory is unreadable\n");
    return 1;
  }
  try {
    const result = await probe({ engineOrigin: ENGINE_ORIGIN, user });
    const problems = credentialProblems(result);
    if (problems.length === 0) {
      io.stdout(`d16: ok (key version ${result.keyVersion})\n`);
      return 0;
    }
    for (const problem of problems) io.stdout(`d16: ${problem}\n`);
    return 1;
  } catch (error) {
    io.stderr(`d16: ${redactDetail(error instanceof Error ? error.message : String(error), [])}\n`);
    return 1;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const code = await credentialProbeMain(process.argv.slice(2), {
    stdout: (text) => process.stdout.write(text),
    stderr: (text) => process.stderr.write(text),
  });
  process.exit(code);
}
