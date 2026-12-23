# Proposal: follow-up 1 for add-web-authoring-assist

## Why
Requested by CiprianSpot, 2026-12-23T00:51:36Z in FB-001 (behaviour, web/src/assist/DescribePanel.tsx:47-77): The panel checks for unsaved edits once, before it reads the saved version. Text the person types while that read is in flight is then replaced by setText, against the requirement that a draft never goes over unsaved edits. Check again when the read answers: if the editor became dirty meanwhile, do not call setText; hold the draft as for an editor that was dirty from the start. A press of Load the draft stays the person's own choice and still loads. Keep every existing test and assertion as it is.

      const placeDraft = async (row: AuthorRoundRow): Promise<boolean> => {
        if (row.draft === null) return false;
        try {
          const detail = await loadVersion(browserSession.api, context.flowId, row.draft.hash);
          if (!mountedRef.current) return false;
          context.setText?.(detail.text, detail);
          return true;
        } catch (error) {
          if (mountedRef.current) setAlert(assistErrorMessage(error));
          return false;
        }
      };

      const finish = async (result: { rounds: AuthorRoundRow[]; error: unknown }): Promise<void> => {
        if (!mountedRef.current) return;
        context.refreshVersions?.();
        const last = result.rounds.at(-1) ?? null;
        const withDraft = finalRound(result.rounds);
        if (result.error !== null) {
          setAlert(assistErrorMessage(result.error));
        } else if (last !== null) {
          setClosing(endText(withDraft ?? last, stoppedRef.current));
        }
        if (withDraft === null || withDraft.draft === null) return;
        const placement = draftPlacement(withDraft, dirtyRef.current ?? false);
        if (placement === "load") {
          await placeDraft(withDraft);
        } else if (placement === "hold") {
          setHeld(withDraft);
        }
      };

Requested by CiprianSpot, 2026-12-23T00:51:37Z in FB-002 (behaviour, web/src/assist/DescribePanel.tsx:60-77): finish sets the closing sentence before the version is read. When that read fails, the alert shows next to a sentence such as 'Draft ready: version 2 (validated). It is in the editor.', which is false. Show the closing sentence only once the draft is in the editor; when the read fails, show the alert and keep the draft reachable with the held state and its button Load the draft. Keep every existing test and assertion as it is.

      const finish = async (result: { rounds: AuthorRoundRow[]; error: unknown }): Promise<void> => {
        if (!mountedRef.current) return;
        context.refreshVersions?.();
        const last = result.rounds.at(-1) ?? null;
        const withDraft = finalRound(result.rounds);
        if (result.error !== null) {
          setAlert(assistErrorMessage(result.error));
        } else if (last !== null) {
          setClosing(endText(withDraft ?? last, stoppedRef.current));
        }
        if (withDraft === null || withDraft.draft === null) return;
        const placement = draftPlacement(withDraft, dirtyRef.current ?? false);
        if (placement === "load") {
          await placeDraft(withDraft);
        } else if (placement === "hold") {
          setHeld(withDraft);
        }
      };

Requested by CiprianSpot, 2026-12-23T00:51:37Z in FB-003 (behaviour, web/src/assist/DescribePanel.tsx:150-163): The box is one row high, so a description that wraps shows two half-cut lines at 1366 and at 390 px (seen in the screenshots of the stack run of 2026-12-23). Let the box grow with its text up to about eight lines and scroll after that. An empty box keeps today's height: the flow page may not become taller than its cap of 3000 px when the panel is idle, and the cap is not raised. No inline style (the sources test forbids it). Keep every existing test and assertion as it is.

              <Field idPrefix={idPrefix} name="description" label="Describe the flow" error={fieldError}>
                {(control) => (
                  <textarea
                    {...control}
                    className="ui-input"
                    rows={1}
                    value={description}
                    onChange={(event) => {
                      setDescription(event.target.value);
                      setFieldError(null);
                    }}
                  />
                )}
              </Field>

Requested by CiprianSpot, 2026-12-23T00:51:37Z in FB-004 (tests): In e2e/test_m10_assist_panel.py the saved draft has version: 1.0.0, the same text as the starter flow, so the Stop test's check of the Flow text passes even if nothing is loaded. Add a new browser test, tagged C-b61f6e36, with a saved version 1 whose text differs from the starter (version: 1.0.7, as in the test plan): press Stop while round 1 is in flight, answer it, and expect the Flow text to contain version: 1.0.7. Do not change the existing tests.

`add-web-authoring-assist` was merged, and a person asked for the changes above in its `feedback.md`. This change carries them out; each task names the finding it answers.

## What Changes
- F-398c9843: Feedback FB-001 (behaviour): Text typed while the saved draft is read is kept
- F-1255d5b1: Feedback FB-002 (behaviour): A failed read of the draft never says it is in the editor
- F-e7246023: Feedback FB-003 (behaviour): The description box shows the whole of a short description
- F-3276d491: Feedback FB-004 (tests): Stop loads the saved text, shown by a draft that differs from the starter

## Impact
The code and the tests of `add-web-authoring-assist`.
