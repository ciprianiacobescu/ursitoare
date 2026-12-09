## Purpose

Storing a payload by value through the run store, so a caller that holds no transaction (the LLM port) can keep a request and an answer as run payloads.

## ADDED Requirements

### Requirement: putPayload stores a value by its canonical digest in both stores
`RunStore.putPayload(ctx, value)` SHALL store the value as the payload of its canonical JSON (sorted keys, one row per tenant and digest, an equal value stored once) and answer its sha256 as lowercase hex, in `createRunStore(pool)` through `envelopeStore.put` in one tenant transaction and in `createMemoryRunStore()` the same way; `getPayload` of that digest SHALL answer the value for the same tenant and `null` for another. A value of more than 1,048,576 canonical bytes SHALL reject `RunDataError` `RUN_DATA_TOO_LARGE`, and a value that is not a payload value (an `undefined` member, a non-finite number, U+0000 or a lone surrogate) `RUN_DATA_INVALID`, each storing nothing.

#### Scenario: One value gives one digest and one row, and the same digest in the memory store
- **WHEN** row U1 of `test-plan.md` § Payload rows runs on `createRunStore(db.appPool)` and on `createMemoryRunStore()` as tenant A: `putPayload` of `{ a: 1 }`, of `{ b: 1, a: 1 }` and of `{ a: 1, b: 1 }`; then `getPayload` of each digest as A and as B
- **THEN** the first answers `015abd7f5cc57a2dd94b7590f04ad8084273905ee33ec5cebeae62276a97f862`, the second and the third `4dad51ac41eb73862fce375fae85ba13711fd19f1b26d8e4b1f9fa405c3d5adf`, equal to `payloadDigest` of the value, in both stores; as A `getPayload` answers `{ a: 1 }` and `{ a: 1, b: 1 }`, as B `null`; the database holds 2 `envelope_payload` rows for A and 0 for B

#### Scenario: An oversized or unstorable value is refused and stores nothing
- **WHEN** row U2 runs `putPayload` on both stores as A with `{ s: "x" }` whose string has 1,048,568 characters (1,048,576 bytes), with 1,048,569 characters, with `{ a: undefined }`, `{ t: "a\u0000b" }` and `{ n: NaN }`
- **THEN** the first answers its digest; the second rejects `RUN_DATA_TOO_LARGE`; the other three reject `RUN_DATA_INVALID`; `getPayload` of the second value's `payloadDigest` is `null` in both stores and the database (fresh for this row) holds 1 `envelope_payload` row for A
