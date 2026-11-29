# Proposal: follow-up 1 for add-hobbyist-compose

## Why
Requested by CiprianSpot, 2026-11-29T12:38:28Z in FB-001 (tests): Add a test that fails on a stray line in Dockerfile or .dockerignore. On 2026-11-29 main's Dockerfile ended with a line `" filePath="/home/runner/.cache/l4/worktrees/.../Dockerfile`, and .dockerignore ended with a line `"` and a similar `filePath=` line. `docker build` stopped with "dockerfile parse error on line 31: unknown instruction", yet every test in test/deploy passed (fixed by hand in 906476e5). The new test reads the repository's Dockerfile and fails when a non-blank line is not a comment, a parser directive, an instruction (FROM, WORKDIR, RUN, COPY, ENV, USER, EXPOSE, CMD and the other Dockerfile instructions) or a continuation of the previous instruction. It reads .dockerignore and fails when a line holds a double quote or `filePath=`. Keep every existing test and assertion as it is.

`add-hobbyist-compose` was merged, and a person asked for the changes above in its `feedback.md`. This change carries them out; each task names the finding it answers.

## What Changes
- F-938942f1: Feedback FB-001 (tests): Dockerfile and .dockerignore checks miss stray lines

## Impact
The code and the tests of `add-hobbyist-compose`.
