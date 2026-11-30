import { randomBytes, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import type { EgressContractTarget } from "../fake-egress/contract.ts";
import { putCredential } from "../fake-egress/vault-client.ts";

const HEADER_NAME = "x-stack-smoke-key";
const AGENT = "stack-smoke";
const FAILED = "unreachable or failed";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function proxySmoke(target: EgressContractTarget): Promise<{ ok: boolean; detail: string }> {
  const serviceId = randomUUID();
  const value = `ss_${randomBytes(12).toString("hex")}`;
  try {
    const put = await putCredential(target.vaultUrl, target.vaultAdmin, {
      tenantId: target.tenantId,
      serviceId,
      authScheme: 1,
      value: Buffer.from(value, "utf8"),
      headerName: HEADER_NAME,
      callerActorId: AGENT,
      targetUrl: target.echo.targetUrl,
    });
    if (put.grpcStatus !== 0) return { ok: false, detail: `vault put answered grpc status ${put.grpcStatus}` };

    const issued = await fetch(`${target.brokerUrl}/v1/issue`, {
      method: "POST",
      headers: { "x-mintkey-service-token": target.brokerServiceToken },
      body: JSON.stringify({
        agent_id: AGENT,
        service_id: serviceId,
        tenant_id: target.tenantId,
        scope: "call",
        ttl_seconds: 60,
      }),
    });
    const issuedText = await issued.text();
    if (issued.status !== 200) return { ok: false, detail: `broker issue answered ${issued.status}` };
    const issuedBody: unknown = JSON.parse(issuedText);
    const token = isRecord(issuedBody) ? issuedBody["token"] : undefined;
    if (typeof token !== "string" || token === "") return { ok: false, detail: "broker issue gave no token" };

    const called = await fetch(`${target.proxyUrl}/${serviceId}/x`, {
      method: "GET",
      headers: { authorization: `Bearer ${token}` },
      redirect: "manual",
    });
    const calledText = await called.text();
    if (called.status !== 200) return { ok: false, detail: `proxy answered ${called.status}` };
    const seen: unknown = JSON.parse(calledText);
    const headers = isRecord(seen) ? seen["headers"] : undefined;
    const injected = isRecord(headers) ? headers[HEADER_NAME] : undefined;
    return injected === value
      ? { ok: true, detail: "the echo saw the injected header" }
      : { ok: false, detail: "the echo did not see the injected header" };
  } catch {
    return { ok: false, detail: FAILED };
  }
}

export function smokeTarget(dir: string): EgressContractTarget {
  const secret = (name: string): string => readFileSync(join(dir, "secrets", name), "utf8").trim();
  return {
    brokerUrl: "http://mintkey-broker:8083",
    proxyUrl: "http://mintkey-proxy:8086",
    vaultUrl: "http://mintkey-vault:8084",
    brokerServiceToken: secret("mk_issue_token"),
    vaultAdmin: { identity: "svcid_ursitoare", token: secret("mk_vault_writer_token") },
    vaultDenied: { identity: "svcid_proxy", token: secret("mk_vault_proxy_token") },
    tenantId: randomUUID(),
    echo: { serviceId: randomUUID(), targetUrl: "https://echo.fake.test" },
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const result = await proxySmoke(smokeTarget(process.env["STACK_DIR"] ?? "/run/stack-e2e"));
  process.stdout.write(`${result.ok ? "ok" : "failed"}: ${result.detail}\n`);
  process.exit(result.ok ? 0 : 1);
}
