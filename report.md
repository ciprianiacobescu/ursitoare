# Delivery plan m8

- Status: stopped
- Repository: https://github.com/ciprianiacobescu/ursitoare
- Target: main at d3bbb5456f75de1c2a1a9b04735a20901a1651f5
- Merge: auto
- Activated by: the+github@ciprianiacobescu.com
- No promotion target is set. Promotion was not performed.
- Written: 2026-12-01T16:39:53Z
- Stopped: unit_halted (openspec:add-stack-conformance): task 6.1: max_task_attempts (3) reached in green on deepseek-free (2), claude-sonnet (3); last failure: red tests still failing: test.support.stack.conformance-steps.test.ts::C-538f6b35 the Python file defines the eight stack tests and obeys its rules

## Units

### openspec:add-web-tool-trust
- Result: integrated at e2e685d811b38a1848a2c793660d37fb413a9454
- Pull request: 186
- Merge commit: e2e685d811b38a1848a2c793660d37fb413a9454
- Post-merge check: pass with profile all (6 gate(s) passed; left out (gates.e2e.serve is set and this runner starts no server): e2e)
- Usage: $17.81, 16 run(s), 1 attempt(s)

### openspec:add-web-ref-carry
- Result: integrated at 7979559b845985c56ba2b276ef2827cf912bc035
- Pull request: 189
- Merge commit: 7979559b845985c56ba2b276ef2827cf912bc035
- Post-merge check: pass with profile all (6 gate(s) passed; left out (gates.e2e.serve is set and this runner starts no server): e2e)
- Usage: $13.84, 8 run(s), 1 attempt(s)

### openspec:add-init-secrets
- Result: integrated at 6284ce7b1577d86b7f283c324fbba3f089e476e9
- Pull request: 192
- Merge commit: 6284ce7b1577d86b7f283c324fbba3f089e476e9
- Post-merge check: pass with profile all (6 gate(s) passed; left out (gates.e2e.serve is set and this runner starts no server): e2e)
- Usage: $3.56, 3 run(s), 1 attempt(s)

### openspec:add-tenant-bootstrap
- Result: integrated at f632d7a2e5818332ed88f0ff9419a7c422da6327
- Pull request: 194
- Merge commit: f632d7a2e5818332ed88f0ff9419a7c422da6327
- Post-merge check: pass with profile all (6 gate(s) passed; left out (gates.e2e.serve is set and this runner starts no server): e2e)
- Usage: $6.82, 2 run(s), 1 attempt(s)

### openspec:add-oidc-backchannel
- Result: integrated at db733e24c7572a16991aa72911ed60a8ae779703
- Pull request: 196
- Merge commit: db733e24c7572a16991aa72911ed60a8ae779703
- Post-merge check: pass with profile all (6 gate(s) passed; left out (gates.e2e.serve is set and this runner starts no server): e2e)
- Usage: $0.74, 2 run(s), 1 attempt(s)

### openspec:add-keycloak-realm
- Result: integrated at 063e2934630210c4526c5a5a376997571157d4e5
- Pull request: 198
- Merge commit: 063e2934630210c4526c5a5a376997571157d4e5
- Post-merge check: pass with profile all (6 gate(s) passed; left out (gates.e2e.serve is set and this runner starts no server): e2e)
- Usage: $0.00, 2 run(s), 1 attempt(s)

### openspec:add-audit-sink
- Result: integrated at 902ca707678a2b8856df58cd4231e517358bede2
- Pull request: 200
- Merge commit: 902ca707678a2b8856df58cd4231e517358bede2
- Post-merge check: pass with profile all (6 gate(s) passed; left out (gates.e2e.serve is set and this runner starts no server): e2e)
- Usage: $0.00, 3 run(s), 1 attempt(s)

### openspec:add-hobbyist-compose
- Result: integrated at 8a0987d35610e656b8e97fb788d38465db2e3874
- Pull request: 202
- Merge commit: 8a0987d35610e656b8e97fb788d38465db2e3874
- Post-merge check: pass with profile all (6 gate(s) passed; left out (gates.e2e.serve is set and this runner starts no server): e2e)
- Usage: $1.89, 5 run(s), 1 attempt(s)

### openspec:add-stack-overlay
- Result: integrated at 0eb349bdbac7ab2b99c420718b8e2d6bffa01e4d
- Pull request: 204
- Merge commit: 0eb349bdbac7ab2b99c420718b8e2d6bffa01e4d
- Post-merge check: pass with profile all (6 gate(s) passed; left out (gates.e2e.serve is set and this runner starts no server): e2e)
- Usage: $4.68, 5 run(s), 1 attempt(s)

### openspec:add-stack-realm-reset
- Result: integrated at 1b482c9f6707ea3accc24cb1481cf42f53a7423b
- Pull request: 206
- Merge commit: 1b482c9f6707ea3accc24cb1481cf42f53a7423b
- Post-merge check: pass with profile all (6 gate(s) passed; left out (gates.e2e.serve is set and this runner starts no server): e2e)
- Usage: $3.13, 4 run(s), 1 attempt(s)

### openspec:add-stack-seeding
- Result: integrated at d8cf1311df57684dee6b156716a4a0700cd155fd
- Pull request: 208
- Merge commit: d8cf1311df57684dee6b156716a4a0700cd155fd
- Post-merge check: pass with profile all (6 gate(s) passed; left out (gates.e2e.serve is set and this runner starts no server): e2e)
- Usage: $15.31, 10 run(s), 1 attempt(s)

### openspec:add-stack-conformance
- Result: not integrated
- Pull request: <forge>/ciprianiacobescu/ursitoare/pull/213
- Merge commit: none
- Post-merge check: not run
- Usage: $10.28, 10 run(s), 1 attempt(s)
- Delegate decisions:
  - Q-003 (technical): accept by the delegate (claude-fable-5-1 via claude-code), $1.74
  - Q-002 (technical): accept by the delegate (claude-fable-5-1 via claude-code), $0.75
  - Q-001 (technical): escalated by the delegate (claude-fable-5-1 via claude-code), $0.69: The question asks the harness to grant Write/Edit (and Bash) permission so the red step of task 3.1 can create its test file. Nothing in the repository settles a tool-permission mode; I cannot verify the denial, cannot change the permission mode, and no answer from the code would unblock the impleme

## Batches

- m8-stack (profile none): not checked

## Usage

- Cost: $92.01
- Of which the readiness review: $13.95
- Runs that dispatched a unit: 70
