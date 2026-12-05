# Delivered shapes restated by add-fake-llm-cassettes

Values from the merged code (main@65a542e3). This unit imports no merged module: it restates the digests its key writer is checked against and the entry guard its recorder follows. Names taken from `add-fake-llm-provider` are in that unit's `design.md` § Interfaces.

## Canonical JSON (`src/runs/store/canonical.ts`, `src/runs/store/validate.ts`)

- `canonical.ts:6-36` (`write`, sorting at `:33`) writes a value as: `null` as `null`; booleans; a number as `0` for `-0`, else `JSON.stringify(n)`; a string as `JSON.stringify(s)`; an array as `[` entries joined by `,` `]`; an object with `Object.keys(record).sort()` (code-unit order) as `{` `"key":value` joined by `,` `}`. `payloadDigest` (`:43-46`) is the SHA-256 hex of the UTF-8 text.
- `validate.ts:15` has `MAX_DEPTH = 64`; `assertPayloadValue` (`:383`, depth test `:405`) refuses a container at depth 64 or more.
- `canonical.test.ts:8-10` pins `FIRST_DIGEST` `51705a2c9eb3e7e410a58f696a770c3ac3885a0cf43eb7fc88f5e47c11d4d30d` for `{ b: 1, a: [true, null] }` and for `{ a: [true, null], b: 1 }` (`:52-53`), `NULL_DIGEST` `74234e98afe7498fb5daf1f36ac2d78acc339464f950703b8c019892f982b90b` for `null` (`:54`) and `EMPTY_OBJECT_DIGEST` `44136fa355b3678a1146ad16f7e8649e94fb4fc21fe77e8310c060f61caaff8a` for `{}` (`:55`); `:56-62` pin `{ b: 1, aa: 2 }` as the digest of `{"aa":2,"b":1}`, the keys U+FF5E and U+1F600 in the order emoji first, `-0` as `0` and `1e21` as `1e+21`; `:63` accepts 64 nested arrays and `:77` refuses 65.
- `cassetteKey` repeats these digests (rows K2 of `test-plan.md`) with its own writer; it differs from `payloadDigest` in not refusing `U+0000` or a lone surrogate in a string, which a request body may hold.

## Entry guard (`test/support/stack/entry-points.test.ts`)

- `:12` `const ENTRY_GUARD = "process.argv[1] === fileURLToPath(import.meta.url)";` the text `record.ts` holds once.
- `:45` and `:59` start a Node file with `spawnSync(process.execPath, argv, { encoding: "utf8", timeout: 60000 })` (the second with an explicit `env`) and read `status` and `stderr`; the row R3 of `test-plan-recorder.md` does the same for `record.ts`; this test is not edited.
