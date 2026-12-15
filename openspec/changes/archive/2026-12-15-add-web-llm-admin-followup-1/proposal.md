# Proposal: follow-up 1 for add-web-llm-admin

## Why
Requested by CiprianSpot, 2026-12-15T09:52:46Z in FB-001 (behaviour, web/src/llm/providers.ts:263-282): F-253e3ec8 (judge finding, waived in round 1 of add-web-llm-admin as Q-004): `registerProvider` sends a provider body whose `id` is not a valid provider id. Spec web-llm "Each call uses its route and each refusal has its text" says the three calls reject a bad id before any call. `storeProviderKey` and `rotateProviderKey` call `checkProviderId` (web/src/llm/providers.ts:278-282); `registerProvider` (providers.ts:263-276) checks only the idempotency key and that the body is a record. It was waived because the id travels in the JSON body, the form's `providerBody` already refuses a bad id, and the server checks it again; the client call should still refuse it like the other two. Do: in `registerProvider`, before the post, read `body.id`; when it is missing, not a string, or does not match `PROVIDER_ID`, throw the same `RangeError("The provider id is not valid.")` that `checkProviderId` throws. Existing callers pass valid ids (ProvidersSection.tsx:107 via `providerBody`; calls.test.ts C1 `{ id: "claude" }` and X5 `{ id: "x" }`), so their tests keep passing unchanged.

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

`add-web-llm-admin` was merged, and a person asked for the changes above in its `feedback.md`. This change carries them out; each task names the finding it answers.

## What Changes
- F-54e5e416: Feedback FB-001 (behaviour): registerProvider refuses a body without a valid provider id before a...

## Impact
The code and the tests of `add-web-llm-admin`.
