# Feedback — add-web-authoring-assist

<!-- l4:feedback v1
Ask for changes here while the unit's branch is open. The easy way is `l4 feedback add` (see `l4 feedback --help`).
An item is read only when its **Status** is `submitted`; `draft` items wait and `withdrawn` items are ignored.
Kinds: refactor · duplication · tests · config · behaviour (see docs/feedback.md).
Do not change item IDs. Commit and push to the l4/… branch: the harness takes submitted items at its next
verification round, turns them into a fix unit and checks that each one was addressed. -->

<!-- l4:feedback-index:start -->
| ID | Status | Kind | Where | Feedback |
|----|--------|------|-------|----------|
| FB-001 | taken | behaviour | web/src/assist/DescribePanel.tsx:47 | Text typed while the saved draft is read is kept |
| FB-002 | taken | behaviour | web/src/assist/DescribePanel.tsx:60 | A failed read of the draft never says it is in the editor |
| FB-003 | taken | behaviour | web/src/assist/DescribePanel.tsx:150 | The description box shows the whole of a short description |
| FB-004 | taken | tests |  | Stop loads the saved text, shown by a draft that differs from the starter |
<!-- l4:feedback-index:end -->

---

## FB-001: Text typed while the saved draft is read is kept

- **Status:** taken
- **Kind:** behaviour
- **Where:** `web/src/assist/DescribePanel.tsx:47-77`
- **Lesson:** no
- **By:** CiprianSpot, 2026-12-23T00:51:36Z

### Code
```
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
```

### Feedback
The panel checks for unsaved edits once, before it reads the saved version. Text the person types while that read is in flight is then replaced by setText, against the requirement that a draft never goes over unsaved edits. Check again when the read answers: if the editor became dirty meanwhile, do not call setText; hold the draft as for an editor that was dirty from the start. A press of Load the draft stays the person's own choice and still loads. Keep every existing test and assertion as it is.

### When / Then
- **When:** the rounds end with a saved draft and a clean editor, and the person types in the Flow text while the read of that version is still in flight
- **Then:** the typed text stays in the editor, the panel's status is the held text of that version and the button Load the draft shows

### Outcome
<!-- written by the harness -->
Taken into add-web-authoring-assist-followup-1

---

## FB-002: A failed read of the draft never says it is in the editor

- **Status:** taken
- **Kind:** behaviour
- **Where:** `web/src/assist/DescribePanel.tsx:60-77`
- **Lesson:** no
- **By:** CiprianSpot, 2026-12-23T00:51:37Z

### Code
```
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
```

### Feedback
finish sets the closing sentence before the version is read. When that read fails, the alert shows next to a sentence such as 'Draft ready: version 2 (validated). It is in the editor.', which is false. Show the closing sentence only once the draft is in the editor; when the read fails, show the alert and keep the draft reachable with the held state and its button Load the draft. Keep every existing test and assertion as it is.

### When / Then
- **When:** the rounds end with a saved draft, the editor is clean and the read of that version answers 503
- **Then:** the panel shows one alert with the fixed text, no text that says the draft is in the editor, and the button Load the draft, which loads the draft when the next read succeeds

### Outcome
<!-- written by the harness -->
Taken into add-web-authoring-assist-followup-1

---

## FB-003: The description box shows the whole of a short description

- **Status:** taken
- **Kind:** behaviour
- **Where:** `web/src/assist/DescribePanel.tsx:150-163`
- **Lesson:** no
- **By:** CiprianSpot, 2026-12-23T00:51:37Z

### Code
```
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
```

### Feedback
The box is one row high, so a description that wraps shows two half-cut lines at 1366 and at 390 px (seen in the screenshots of the stack run of 2026-12-23). Let the box grow with its text up to about eight lines and scroll after that. An empty box keeps today's height: the flow page may not become taller than its cap of 3000 px when the panel is idle, and the cap is not raised. No inline style (the sources test forbids it). Keep every existing test and assertion as it is.

### When / Then
- **When:** a description of about 200 characters is in the box at 1366 px and at 390 px wide
- **Then:** the box is tall enough to show all of its text without scrolling inside it (its scrollHeight is not more than its clientHeight), and an empty box is as high as before

### Outcome
<!-- written by the harness -->
Taken into add-web-authoring-assist-followup-1

---

## FB-004: Stop loads the saved text, shown by a draft that differs from the starter

- **Status:** taken
- **Kind:** tests
- **Lesson:** no
- **By:** CiprianSpot, 2026-12-23T00:51:37Z

### Feedback
In e2e/test_m10_assist_panel.py the saved draft has version: 1.0.0, the same text as the starter flow, so the Stop test's check of the Flow text passes even if nothing is loaded. Add a new browser test, tagged C-b61f6e36, with a saved version 1 whose text differs from the starter (version: 1.0.7, as in the test plan): press Stop while round 1 is in flight, answer it, and expect the Flow text to contain version: 1.0.7. Do not change the existing tests.

### Outcome
<!-- written by the harness -->
Taken into add-web-authoring-assist-followup-1
