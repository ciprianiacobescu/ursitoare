import { AuditError } from "./errors.ts";
import type { AuditEventInput } from "./event.ts";
import { isSecretKeyName, validateEvent } from "./event.ts";

export const SINK_ROLE: string = "mintkey:sink";

export const SINK_REFUSAL_EVENT: string = "audit.sink_refused";

export type SinkEmitter = "broker" | "proxy";

export interface SinkEvent {
  event_type: string;
  tenant_id: string;
  actor_id?: string | null;
  actor_type: string;
  target_id?: string | null;
  target_type?: string | null;
  payload?: Record<string, unknown> | null;
}

export type SinkMapping =
  | { ok: true; event: AuditEventInput }
  | { ok: false; reason: "tenant_mismatch" | "event_type" | "payload" };

const EVENT_TYPE_PATTERN = /^[a-z][a-z0-9_.]{0,63}$/;
const MK_FIELD_PATTERN = /^[\x21-\x7e]{1,200}$/;
const MAX_DEPTH = 64;
const SECRET_PARTS = [
  "authorization",
  "cookie",
  "bearer",
  "session",
  "privatekey",
] as const;

interface RedactionState {
  tooDeep: boolean;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value) as object | null;
  return proto === Object.prototype || proto === null;
}

function hasControlCharacter(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

function isIdentifier(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length >= 1 &&
    value.length <= 200 &&
    !hasControlCharacter(value)
  );
}

function isSecretName(key: string): boolean {
  if (isSecretKeyName(key)) {
    return true;
  }
  const normalized = key.toLowerCase().replace(/[^a-z0-9]/g, "");
  return SECRET_PARTS.some((part) => normalized.includes(part));
}

function redact(
  value: unknown,
  removed: Set<string>,
  depth: number,
  state: RedactionState,
): unknown {
  if (Array.isArray(value)) {
    if (depth >= MAX_DEPTH) {
      state.tooDeep = true;
      return value;
    }
    return value.map((item) => redact(item, removed, depth + 1, state));
  }
  if (isPlainObject(value)) {
    if (depth >= MAX_DEPTH) {
      state.tooDeep = true;
      return value;
    }
    const output: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      if (isSecretName(key)) {
        removed.add(key);
        continue;
      }
      output[key] = redact(item, removed, depth + 1, state);
    }
    return output;
  }
  return value;
}

export function mapMintkeyEvent(
  body: SinkEvent,
  emitter: SinkEmitter,
  mintkeyTenantUuid: string,
): SinkMapping {
  if (body.tenant_id.toLowerCase() !== mintkeyTenantUuid.toLowerCase()) {
    return { ok: false, reason: "tenant_mismatch" };
  }
  if (!EVENT_TYPE_PATTERN.test(body.event_type)) {
    return { ok: false, reason: "event_type" };
  }

  const removed = new Set<string>();
  const state: RedactionState = { tooDeep: false };
  const redacted = redact(body.payload ?? {}, removed, 0, state);
  if (state.tooDeep) {
    return { ok: false, reason: "payload" };
  }

  const payload: Record<string, unknown> = { ...(redacted as Record<string, unknown>) };
  payload.emitter = emitter;
  payload.mintkey_actor_type = body.actor_type;
  if (removed.size > 0) {
    payload.redacted_keys = [...removed].sort();
  } else {
    delete payload.redacted_keys;
  }

  const actorId = isIdentifier(body.actor_id)
    ? body.actor_id
    : `mintkey-${emitter}`;
  const actor: { kind: "service"; id: string } = { kind: "service", id: actorId };

  const event: AuditEventInput = {
    eventType: body.event_type,
    actor,
    payload,
    origin: "mintkey",
  };

  if (
    typeof body.target_type === "string" &&
    EVENT_TYPE_PATTERN.test(body.target_type) &&
    isIdentifier(body.target_id)
  ) {
    event.target = { kind: body.target_type, id: body.target_id };
  }

  const wireJti = isPlainObject(body.payload) ? body.payload.jti : undefined;
  if (typeof wireJti === "string" && MK_FIELD_PATTERN.test(wireJti)) {
    event.mk = { jti: wireJti };
  }

  try {
    validateEvent(event);
  } catch (err) {
    if (err instanceof AuditError) {
      return { ok: false, reason: "payload" };
    }
    throw err;
  }

  return { ok: true, event };
}

export function refusalEvent(
  emitter: SinkEmitter,
  reason: string,
  eventType: unknown,
): AuditEventInput {
  const payload: Record<string, unknown> = { reason, emitter };
  if (typeof eventType === "string" && EVENT_TYPE_PATTERN.test(eventType)) {
    payload.event_type = eventType;
  }
  return {
    eventType: SINK_REFUSAL_EVENT,
    actor: { kind: "service", id: `mintkey-${emitter}` },
    payload,
  };
}
