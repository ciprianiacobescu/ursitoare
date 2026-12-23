# Feedback — add-web-llm-runs

<!-- l4:feedback v1
Ask for changes here while the unit's branch is open. The easy way is `l4 feedback add` (see `l4 feedback --help`).
An item is read only when its **Status** is `submitted`; `draft` items wait and `withdrawn` items are ignored.
Kinds: refactor · duplication · tests · config · behaviour (see docs/feedback.md).
Do not change item IDs. Commit and push to the l4/… branch: the harness takes submitted items at its next
verification round, turns them into a fix unit and checks that each one was addressed. -->

<!-- l4:feedback-index:start -->
| ID | Status | Kind | Where | Feedback |
|----|--------|------|-------|----------|
| FB-001 | taken | behaviour | web/src/kit/theme.css:244 | Cards on the run page keep their content at the top |
| FB-002 | taken | behaviour | web/src/runs/RunPage.tsx:433 | An LLM call shows how long it took |
<!-- l4:feedback-index:end -->

---

## FB-001: Cards on the run page keep their content at the top

- **Status:** taken
- **Kind:** behaviour
- **Where:** `web/src/kit/theme.css:244-257`
- **Lesson:** no
- **By:** CiprianSpot, 2026-12-23T00:51:38Z

### Code
```
.ui-section {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: var(--ui-space-3);
  padding: var(--ui-space-4);
  border: 1px solid var(--ui-color-divider);
  border-radius: var(--ui-radius-lg);
  background: var(--ui-color-bg);
  box-shadow: var(--ui-shadow-sm);
}

.ui-section > :not(.ui-section-title, .ui-section-actions) {
  grid-column: 1 / -1;
}
```

### Feedback
On the run page two cards share a grid row, so the shorter one is stretched, and its own grid stretches its rows: the content of Timeline, Step details and LLM calls floats in the middle of the card (seen at 1366 px in the stack runs of 2026-12-15 and 2026-12-23). Pack the rows of a section at its top. Keep every existing test and assertion as it is.

### When / Then
- **When:** a completed run with one LLM call is open at 1366 px, its LLM step is selected and the Step details card is taller than the Timeline card
- **Then:** in each card the first content element starts directly under the title, with the same gap in the short card as in the tall one

### Outcome
<!-- written by the harness -->
Taken into add-web-llm-runs-followup-1

---

## FB-002: An LLM call shows how long it took

- **Status:** taken
- **Kind:** behaviour
- **Where:** `web/src/runs/RunPage.tsx:433-456`
- **Lesson:** no
- **By:** CiprianSpot, 2026-12-23T00:51:38Z

### Code
```
                {llmCalls.kind === "rows" ? (
                  <ul className="runs-hook-list" aria-label="LLM calls">
                    {llmCalls.rows.map((row, index) => (
                      <li key={`${row.text}-${String(index)}`}>
                        <span className="[overflow-wrap:anywhere]">{row.text}</span>
                        {row.badges.map((badge) => (
                          <Badge key={badge.text} tone={badge.tone}>
                            {badge.text}
                          </Badge>
                        ))}
                        <dl className="runs-details">
                          {row.details.map((detail) => (
                            <div className="runs-detail-row" key={detail.term}>
                              <dt>{detail.term}</dt>
                              <dd>{detail.value}</dd>
                            </div>
                          ))}
                        </dl>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </Section>
            )}
```

### Feedback
An entry of LLM calls shows alias, snapshot, tokens and cost, but not how long the call took, although the view already holds startedAt and endedAt. Add a Duration row from those two, in the duration format the page already uses, and leave it out while the call has not ended. Keep every existing test and assertion as it is.

### When / Then
- **When:** the run page shows an LLM call that started at 10:00:00.000 and ended at 10:00:07.300, and one that has not ended
- **Then:** the first entry has the detail Duration with 7.3 s in the page's duration format, and the second has no Duration detail

### Outcome
<!-- written by the harness -->
Taken into add-web-llm-runs-followup-1
