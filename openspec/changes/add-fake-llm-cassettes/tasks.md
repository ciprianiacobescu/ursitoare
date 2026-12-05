Tests follow `test-plan.md`, `test-plan-recorder.md` and `test-plan-transcripts.md`. Every test starts, inside its body, with a `typeof` assertion per function it calls, wraps a call that can reach a scaffold stub in `attempt` (the value or `{ thrown }`) so a stub's throw fails by assertion, closes its fakes and servers in `finally`, and uses `node:assert/strict` and `node:http`. A test writes files only to a `mkdtemp` directory; the committed `test/support/fake-llm/transcripts/` is only read. Red tests import each name from the file `design.md` § Interfaces names, never through another file. Each test file declares its own `post`, `H`, `enc`, `server` and `wire` helpers (`test-plan.md` § Constants, `test-plan-recorder.md` § Recorder rows); the unit creates no shared helper file. No task runs anything but `pnpm run test <path>`. No STACK-ONLY criterion. Red tests that read the committed transcripts fail by assertion until task 3.1, as the scaffold's `loadTranscripts` throws.

## 1. The key

- [x] 1.1 Proves scenario "Keys ignore layout and follow every value". Write `test/support/fake-llm/cassette.test.ts` first (rows K1 to K4), then replace the `cassetteKey` and `replayCassette` stubs in `test/support/fake-llm/cassette.ts` (the local canonical writer; `cassetteOf` stays a stub until 3.2) and create `test/support/fake-llm/events.ts` holding the shape list `SHAPES` only (internal; types only from `index.ts`). Run `pnpm run test test/support/fake-llm/cassette.test.ts`

## 2. The sanitiser

- [x] 2.1 Proves scenario "Secrets, ids and tokens go and the structure stays" (rows Z1 to Z4; Z5 is task 3.1's). Write `test/support/fake-llm/sanitise.test.ts` first, then replace the `sanitise` stub in `test/support/fake-llm/transcripts.ts`. Run `pnpm run test test/support/fake-llm/sanitise.test.ts`

## 3. Transcripts and cassettes from them

- [x] 3.1 Proves scenarios "The loader returns the five files in order" and "A malformed file is rejected by member", row Z5, and the edge replies of "Entries carry the key, the reported model and the delta count" (row O3). Write `test/support/fake-llm/transcripts.test.ts` first (rows L1 to L3, Z5, O3), then create the five files of `test-plan-transcripts.md` in `test/support/fake-llm/transcripts/`, replace the `loadTranscripts`, `loadTranscriptsFrom` and `replyOfTranscript` stubs in `test/support/fake-llm/transcripts.ts`, and add the wire parser and the readers of `design.md` § Event reading to `test/support/fake-llm/events.ts`. Run `pnpm run test test/support/fake-llm/transcripts.test.ts`
- [ ] 3.2 Proves scenario "Entries carry the key, the reported model and the delta count" (rows O1 and O2). Write `test/support/fake-llm/cassette-of.test.ts` first, then replace the `cassetteOf` stub in `test/support/fake-llm/cassette.ts`. Run `pnpm run test test/support/fake-llm/cassette-of.test.ts`

## 4. The fake consults a cassette

- [ ] 4.1 Proves scenarios "Hits in every shape, in both stream modes, ahead of the rules", "A changed request is a miss and nothing else answers" and "Bad cassette options reject the start". Write `test/support/fake-llm/fake-cassette.test.ts` first (rows F1 to F8), then edit `test/support/fake-llm/index.ts` (the members `cassette` and `cassetteOnly` of `FakeLlmOptions`, their checks, the start-time copy) and `test/support/fake-llm/server.ts` (the cassette step after checks (1) to (6): a hit becomes the request's reply, a `cassetteOnly` miss answers 409 and ends the request). Run `pnpm run test test/support/fake-llm/fake-cassette.test.ts`; the tests of the base unit in `test/support/fake-llm/` stay green (run `pnpm run test test/support/fake-llm/transport.test.ts` and `pnpm run test test/support/fake-llm/rules.test.ts`)

## 5. The transcript contract

- [ ] 5.1 Proves scenario "The contract passes a cassette fake and fails by check elsewhere". Write `test/support/fake-llm/transcript-contract.test.ts` first (rows C1 to C6; the forwarder and the closed port close in `finally`), then replace the `transcriptContract` stub in `test/support/fake-llm/contract.ts` (its own use of `node:http` and `node:https`, a 15 s limit per request as `fakeLlmContract` has). Run `pnpm run test test/support/fake-llm/transcript-contract.test.ts`

## 6. The recorder

- [ ] 6.1 Proves scenarios "A bad start prints one line and sends nothing" and "A text scan finds no environment read". Write `test/support/fake-llm/record-start.test.ts` first (rows R1 to R3 and N1, N2; the spawn uses `process.execPath` with `env: {}` and a 60 s limit, as `test/support/stack/entry-points.test.ts` does), then replace the `recordMain` stub in `test/support/fake-llm/record.ts`: the four checks, their lines and codes, and the entry block that is the only `process.env` read. Run `pnpm run test test/support/fake-llm/record-start.test.ts`
- [ ] 6.2 Proves scenarios "A recording equals the transcript it replays" and "Each refusal exits 1 with an empty directory" (rows R4 to R9). Write `test/support/fake-llm/record-run.test.ts` first, then complete `recordMain` in `test/support/fake-llm/record.ts`: the request per shape, the wire parse through `events.ts`, the transcript, `sanitise`, the key check, the file with mode 0644 and the lines. Run `pnpm run test test/support/fake-llm/record-run.test.ts`
