# Proposal: follow-up 1 for add-web-llm-runs

## Why
Requested by CiprianSpot, 2026-12-23T00:51:38Z in FB-001 (behaviour, web/src/kit/theme.css:244-257): On the run page two cards share a grid row, so the shorter one is stretched, and its own grid stretches its rows: the content of Timeline, Step details and LLM calls floats in the middle of the card (seen at 1366 px in the stack runs of 2026-12-15 and 2026-12-23). Pack the rows of a section at its top. Keep every existing test and assertion as it is.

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

Requested by CiprianSpot, 2026-12-23T00:51:38Z in FB-002 (behaviour, web/src/runs/RunPage.tsx:433-456): An entry of LLM calls shows alias, snapshot, tokens and cost, but not how long the call took, although the view already holds startedAt and endedAt. Add a Duration row from those two, in the duration format the page already uses, and leave it out while the call has not ended. Keep every existing test and assertion as it is.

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

`add-web-llm-runs` was merged, and a person asked for the changes above in its `feedback.md`. This change carries them out; each task names the finding it answers.

## What Changes
- F-79fb8317: Feedback FB-001 (behaviour): Cards on the run page keep their content at the top
- F-40e6005e: Feedback FB-002 (behaviour): An LLM call shows how long it took

## Impact
The code and the tests of `add-web-llm-runs`.
