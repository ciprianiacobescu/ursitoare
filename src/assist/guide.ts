// A source constant equal to docs/authoring/format.md (the Dockerfile copies src, not docs); guide.test.ts keeps them equal.

export const AUTHOR_GUIDE: string = `# Flow format v0

A flow document is plain JSON. It is written as YAML or JSON text, parsed into a
plain document, validated, and then reduced to one canonical JSON string whose
SHA-256 hash pins a published version. This page documents the format itself;
validation lives in the validator unit.

## Top-level fields

Every flow has the top-level fields \`ursitoare\`, \`flow\`, \`version\`, \`description\`,
\`inputs\`, \`start\`, \`nodes\`, \`hooks\` and \`expose\`. Of these, \`ursitoare\`, \`flow\`,
\`version\`, \`inputs\`, \`start\` and \`nodes\` are required; \`description\`, \`hooks\` and
\`expose\` are optional.

- \`ursitoare\` identifies the format version; v0 documents use \`"0.1"\`.
- \`flow\` is the flow name, in lower-case kebab or snake case.
- \`version\` is the document version string.
- \`description\` is free text and is left untouched by canonicalisation.
- \`inputs\` is a JSON Schema object describing the flow inputs.
- \`start\` names the entry node id.
- \`nodes\` maps node ids to node objects. A node id is lower-case snake_case,
  at most 128 characters, and starts with a letter.
- \`hooks\` is an optional list of hook rules.
- \`expose\` is optional; its only v0 value is \`"mcp"\`.

## Node kinds

There are fourteen node kinds: \`block\`, \`code\`, \`llm.extract\`,
\`llm.generate\`, \`llm.decide\`, \`agent\`, \`switch\`, \`human.approval\`,
\`human.form\`, \`foreach\`, \`subflow\`, \`delegate\`, \`wait\` and \`end\`.

Every node may carry the v0.2 fields \`tags\`, \`pre\` and \`post\`; \`pre\` and \`post\`
are lists of hooks that run before and after the node.

The LLM nodes (\`llm.extract\`, \`llm.generate\`, \`llm.decide\` and \`agent\`) may also
carry the v0.2 tuning fields \`profile\`, \`skills\`, \`skill_mode\`, \`context\` and
\`context_budget\`. \`skill_mode\` is \`bound\` or \`catalog\`. \`context_budget\`
declares a \`total_tokens\` budget.

A \`context\` entry names one approved fact: \`source\` is the uri of a source an admin has registered and not retired, \`tier\` is \`approved\` or \`unreviewed\`, \`scope\` holds \`tenant\`, \`role\` and \`step\` as plain text (\`run\`, \`actor\`, \`self\` or a literal, never a reference) and narrows nothing while facts are tenant-wide, \`budget\` holds \`max_tokens\` (an integer of at least 1) and \`max_age\` (hours or days, such as \`12h\` or \`30d\`), and \`on_unanswerable\` is accepted and read by nothing. \`context_budget\` needs \`total_tokens\`, an integer of at least 1. A source that is not registered, or is retired, is \`L2_UNKNOWN_CONTEXT_SOURCE\`, whatever \`tier\` the entry declares.

\`budget\` bounds one visit of an LLM node: \`max_calls\` is an integer from 1 to 10, and \`max_cost_micros\` is an integer from 0 in the micro-units of the alias price currency. \`abstain_outcome\` names one of the \`outcomes\` of an \`llm.decide\` node.

An LLM node names its model with \`profile: name@alias\`, for example
\`profile: invoice-extract@production\`. The field \`model_profile: name\` stays
accepted and means \`name@production\`. A node that names neither uses
\`default@production\`. The format version stays \`0.1\`.

Value-holding fields differ per kind: \`with\` for \`block\`, \`subflow\` and
\`delegate\`; \`input\` for \`code\` and the LLM kinds; \`items\` and \`with\` for
\`foreach\`; \`summary\` for \`human.approval\`; \`on\` for \`switch\`; \`output\` for
\`end\`. References are allowed in these fields; text elsewhere is literal.

## Hooks

A \`hooks\` entry is a hook rule with an \`id\`, an optional \`match\` selector (an absent one selects every node)
and optional \`pre\` and \`post\` hook definitions. A selector may filter by \`kind\`, \`effect\`,
\`nodes\` or \`tags\`. The \`effect\` values are \`read\`, \`write\`, \`send\`, \`pay\`,
\`human\` and \`none\`. A rule may also constrain the previous edge with \`when\`,
whose \`from\` and \`next\` selectors and \`outcome\` list narrow when it applies.

A hook definition has a \`kind\` of \`code\` or \`block\`. Both may have an \`id\`, a
\`when\` condition and an \`input\` value mapping. A \`code\` hook adds a \`source\`
string, optional \`routes\`, \`max_retries\` and \`allow_effect_retry\`. A \`block\`
hook adds \`uses\`, \`with\` and an optional \`on_error\` of \`fail\` or \`continue\`.

A value inside a block hook's \`with\` may reference the hook itself with the
\`hook\` root, for example \`hook.input\` or \`hook.output\`.

## References

A reference is written \`\${{ <reference> }}\`. The reference roots are \`inputs\`,
\`nodes\`, \`item\` and \`hook\`.

- \`inputs.<path>\` reads a flow input.
- \`nodes.<id>.output.<path>\` reads a node output.
- \`nodes.<id>.outcome\` reads a decision outcome.
- \`item\` and \`item.<path>\` read the current \`foreach\` item.
- \`hook.<scope>.<path>\` reads the current hook; the scopes are \`input\`,
  \`output\`, \`node\`, \`next\` and \`from\`.

Path segments are letters, digits and underscores. Node ids start with a
lower-case letter. Canonical JSON re-prints each reference in a value field as
\`\${{ <reference> }}\`, but leaves text around references, \`source\`,
\`instructions\`, \`goal\` and \`description\` unchanged.

## Running code and hooks

\`code\` nodes and \`code\` hooks run pure JavaScript with no I/O. A node has at most 16 pre-hooks and 16 post-hooks (16 hooks in all), a flow at most 16 rules, and a hook or rule id at most 64 characters.

- A code node body reads its input as \`input\`.
- A code node body must return an object.
- A code node body is pure: it does no I/O.
- A code node body sees a clock frozen to the run's step time.
- A code node body sees a seeded \`Math.random\`.
- A code node body runs under \`CODE_LIMITS\` (1000 ms, 32 MiB).
- A code hook body reads \`ctx\` and returns nothing or an object with an \`action\`.
- A code hook body runs under \`HOOK_LIMITS\`, the same 1000 ms and 32 MiB.
- \`continue\` lets the node go on; a pre-hook may replace its input and a post-hook its output.
- \`skip\` lets a pre-hook answer with the node's \`output\`, so the node does no work.
- \`redirect\` lets a post-hook send the run to a node of its \`routes\` instead of the node's successor.
- \`retry\` lets a post-hook run the node and its post-hooks again as the next attempt, without its pre-hooks, up to \`max_retries\`.
- \`fail\` lets a pre-hook or a post-hook fail the node and the run with its \`reason\`.
- A pre-hook may return: continue (with input), skip (read block or code node only), fail.
- A post-hook may return: continue (with output on a code or block node), redirect (from a code, switch, wait or block node, to a node in routes, never an effect node), retry (with max_retries; an effect node needs allow_effect_retry; never on pay), fail.
- A node has at most 16 pre-hooks and 16 post-hooks, a flow at most 16 rules, and a hook or rule id at most 64 characters.
- \`max_retries\` is an integer from 1 to 5, set only on a post code hook.
- A retry never re-pays: \`max_retries\` is refused (\`H_RETRY_SCOPE\`) on a \`pay\` node and when the node's post-hooks hold a \`pay\` block hook, and a \`send\`, \`write\` or unknown-effect node or post block hook needs \`allow_effect_retry: true\`.
- A hook route into a node of effect \`write\`, \`send\`, \`pay\` or unknown (an agent, a subflow) is refused (\`H_ROUTE_EFFECT\`).

## Errors

Parsing returns either a document or one error whose code is a stable string:

- \`FORMAT_TOO_LARGE\` — the text is larger than \`maxBytes\`.
- \`FORMAT_TOO_DEEP\` — a container is nested deeper than \`maxDepth\`.
- \`FORMAT_ALIAS_LIMIT\` — YAML alias expansion exceeds \`maxAliasCount\`.
- \`FORMAT_YAML_SYNTAX\` — YAML is malformed, including multiple documents.
- \`FORMAT_JSON_SYNTAX\` — JSON is malformed.
- \`FORMAT_DUPLICATE_KEY\` — a YAML mapping repeats a key.
- \`FORMAT_UNSUPPORTED_TAG\` — a custom or unsupported YAML tag is present.
- \`FORMAT_NOT_JSON\` — a value is not plain JSON, such as \`!!binary\`, a
  timestamp, \`NaN\`, a NUL character or a lone surrogate.

Canonicalisation throws \`FormatError\` with \`FORMAT_NOT_JSON\` or
\`FORMAT_TOO_DEEP\`.

## Parse limits

Parsing is bounded in size, depth and alias count. The defaults are
\`maxBytes\` of \`1048576\` (1 MiB, measured in UTF-8 bytes before parsing),
\`maxDepth\` of \`64\` (the root container is depth 1) and \`maxAliasCount\` of
\`20\`. A caller may lower a limit; a value that is not a non-negative integer is
ignored and a value above the default is lowered to it.

## Content hash

\`contentHash\` returns \`sha256\` followed by a colon and the 64 lower-case hex
digits of the SHA-256 of the UTF-8 bytes of the canonical JSON. Surface form,
key order and spacing inside \`\${{ }}\` do not change the hash; any real change
does.

## Example

\`\`\`yaml
ursitoare: "0.1"
flow: invoices
version: "1.0.0"
description: "Extract the total from an invoice"
inputs:
  type: object
  properties:
    invoice_id:
      type: string
start: fetch
nodes:
  fetch:
    kind: block
    uses: invoices.get@1
    with:
      invoice_id: "\${{ inputs.invoice_id }}"
    next: extract
  extract:
    kind: llm.extract
    input:
      text: "\${{ nodes.fetch.output.raw_text }}"
    instructions: "Return the invoice total."
    output_schema:
      type: object
      properties:
        total:
          type: number
    next: decide
  decide:
    kind: switch
    on: "\${{ nodes.extract.output.total }}"
    cases:
      zero: done
    default: done
  done:
    kind: end
    status: completed
\`\`\`
`;
