# Feedback — add-hobbyist-compose

<!-- l4:feedback v1
Ask for changes here while the unit's branch is open. The easy way is `l4 feedback add` (see `l4 feedback --help`).
An item is read only when its **Status** is `submitted`; `draft` items wait and `withdrawn` items are ignored.
Kinds: refactor · duplication · tests · config · behaviour (see docs/feedback.md).
Do not change item IDs. Commit and push to the l4/… branch: the harness takes submitted items at its next
verification round, turns them into a fix unit and checks that each one was addressed. -->

<!-- l4:feedback-index:start -->
| ID | Status | Kind | Where | Feedback |
|----|--------|------|-------|----------|
| FB-001 | addressed | tests |  | Dockerfile and .dockerignore checks miss stray lines |
<!-- l4:feedback-index:end -->

---

## FB-001: Dockerfile and .dockerignore checks miss stray lines

- **Status:** addressed
- **Kind:** tests
- **Lesson:** no
- **By:** CiprianSpot, 2026-11-29T12:38:28Z

### Feedback
Add a test that fails on a stray line in Dockerfile or .dockerignore. On 2026-11-29 main's Dockerfile ended with a line `" filePath="/home/runner/.cache/l4/worktrees/.../Dockerfile`, and .dockerignore ended with a line `"` and a similar `filePath=` line. `docker build` stopped with "dockerfile parse error on line 31: unknown instruction", yet every test in test/deploy passed (fixed by hand in 906476e5). The new test reads the repository's Dockerfile and fails when a non-blank line is not a comment, a parser directive, an instruction (FROM, WORKDIR, RUN, COPY, ENV, USER, EXPOSE, CMD and the other Dockerfile instructions) or a continuation of the previous instruction. It reads .dockerignore and fails when a line holds a double quote or `filePath=`. Keep every existing test and assertion as it is.

### Outcome
<!-- written by the harness -->
Addressed in round 1 at cb7c5adbcf: test/deploy/dockerfile-stray.test.ts adds tests that read the committed Dockerfile and .dockerignore and fail on stray lines (non-comment/non-directive/non-instruction/non-continuation for Dockerfile; double quote or filePath= for dockerignore), and feedback.md marks FB-001 taken.
