# Feedback — add-web-llm-admin

<!-- l4:feedback v1
Ask for changes here while the unit's branch is open. The easy way is `l4 feedback add` (see `l4 feedback --help`).
An item is read only when its **Status** is `submitted`; `draft` items wait and `withdrawn` items are ignored.
Kinds: refactor · duplication · tests · config · behaviour (see docs/feedback.md).
Do not change item IDs. Commit and push to the l4/… branch: the harness takes submitted items at its next
verification round, turns them into a fix unit and checks that each one was addressed. -->

<!-- l4:feedback-index:start -->
| ID | Status | Kind | Where | Feedback |
|----|--------|------|-------|----------|
| FB-001 | addressed | behaviour | web/src/llm/providers.ts:263 | registerProvider refuses a body without a valid provider id before any call |
<!-- l4:feedback-index:end -->

---

## FB-001: registerProvider refuses a body without a valid provider id before any call

- **Status:** addressed
- **Kind:** behaviour
- **Where:** `web/src/llm/providers.ts:263-282`
- **Lesson:** no
- **By:** CiprianSpot, 2026-12-15T09:52:46Z

### Code
```typescript
export async function registerProvider(
  api: Api<"post">,
  body: unknown,
  key: string,
): Promise<ProviderView> {
  checkKey(key);
  if (!isRecord(body)) throw new RangeError("The provider body is not valid.");
  const answer: unknown = await api.post("/llm-providers", body, {
    headers: { "Idempotency-Key": key },
  });
  const view = parseProvider(answer);
  if (view === null) throw invalid("provider");
  return view;
}

function checkProviderId(providerId: string): void {
  if (!PROVIDER_ID.test(providerId)) {
    throw new RangeError("The provider id is not valid.");
  }
}
```

### Feedback
F-253e3ec8 (judge finding, waived in round 1 of add-web-llm-admin as Q-004): `registerProvider` sends a provider body whose `id` is not a valid provider id.

Spec web-llm "Each call uses its route and each refusal has its text" says the three calls reject a bad id before any call. `storeProviderKey` and `rotateProviderKey` call `checkProviderId` (web/src/llm/providers.ts:278-282); `registerProvider` (providers.ts:263-276) checks only the idempotency key and that the body is a record. It was waived because the id travels in the JSON body, the form's `providerBody` already refuses a bad id, and the server checks it again; the client call should still refuse it like the other two.

Do: in `registerProvider`, before the post, read `body.id`; when it is missing, not a string, or does not match `PROVIDER_ID`, throw the same `RangeError("The provider id is not valid.")` that `checkProviderId` throws. Existing callers pass valid ids (ProvidersSection.tsx:107 via `providerBody`; calls.test.ts C1 `{ id: "claude" }` and X5 `{ id: "x" }`), so their tests keep passing unchanged.

### When / Then
- **When:** registerProvider is called with a record body whose id is missing, is not a string, or does not match the provider id pattern (for example { id: "Bad" }, {}, { id: 7 })
- **Then:** it rejects with RangeError "The provider id is not valid." and the api's post is called 0 times

### Outcome
<!-- written by the harness -->
Addressed in round 1 at 43cbcde900: web/src/llm/providers.ts:270-272
