# Test plan: calls, error texts and names

Same rig as `test-plan.md` (recording fake `api`, `settle`, `ApiRequestError(status, code, "m", { details })`); `PV1` to `PV3` are defined there.

## Call rows (`C`, `X`, `calls.test.ts`)

| Row | Step | Result |
|---|---|---|
| C1 | `registerProvider(api, { id: "claude" }, "k1")` over `[PV1]` | the view of `PV1`; one `post` `/llm-providers`, body `{ id: "claude" }`, `opts` `{ headers: { "Idempotency-Key": "k1" } }` |
| C2 | `storeProviderKey(api, "claude", { value: "v" }, "k2")` over `[{ id: "c", serviceId: "s", authScheme: "API_KEY_HEADER", headerName: "x-api-key", targetOrigin: "https://api.anthropic.com", keyVersion: 1 }]` | 1; `post` `/llm-providers/claude/credential`, body `{ value: "v" }`, key `k2` |
| C3 | `rotateProviderKey(api, "claude", { value: "v" }, "k3")` over `[{ keyVersion: 2 }]` | 2; `post` `/llm-providers/claude/credential/rotate`, key `k3` |
| X1 to X3 | `storeProviderKey` with id `Bad`; with key ` `; with body `"str"` | rejects `RangeError`, 0 calls, three times |
| X4 to X6 | over `[{ junk: 1 }]`: `storeProviderKey(api, "claude", { value: "v" }, "k")`; `registerProvider(api, { id: "x" }, "k")`; `rotateProviderKey(api, "claude", { value: "v" }, "k")` | rejects `INVALID_RESPONSE` 200, 1 call each |

## Error rows (`E`, `calls.test.ts`; `llmErrorMessage` after `registerLlmMessages()` twice)

| Row | Error | Text |
|---|---|---|
| E1 to E3 | 409 `ALREADY_EXISTS` details `{ id }`; `{ llmProviderId }`; none | "A provider with that id already exists. Choose another id."; "This provider already has a key. Rotate it instead."; "That name is already taken. Choose another." |
| E4 to E6 | 404 `NOT_FOUND` details `{ llmProviderId }`; `{ providerId, reason: "missing" }`; none | "That provider does not exist." twice; "That item does not exist, or you cannot see it." |
| E7, E8 | 403 `FORBIDDEN` with `decisionId` `dec_1`; without | "You are not allowed to do this. If you think you should be, give the decision id to an administrator. Decision id: dec_1"; the same without the last sentence |
| E9 to E12 | 422 `OPERATION_REFUSED` reason `no_key_needs_ollama`; `scheme`; `__proto__`; none | "Only a local Ollama provider can be registered without a key."; "Use an https origin. Tick Local origin for an http or private-address origin."; "The engine refused this operation." twice |
| E13 to E15 | 503 `EGRESS_UNAVAILABLE` reason `vault_not_configured`; `unavailable`; none | "The key vault is not configured. Ask an operator."; "The key vault is unavailable. Try again in a moment." twice |
| E16 to E19 | 400 `VALIDATION_FAILED` with a field message `sk-secret`; 422 `IDEMPOTENCY_KEY_REUSED`; `new Error("sk-secret")`; `ApiRequestError(0, "NETWORK_ERROR")` | "Some of the information is not valid. Check it and try again."; "Something went wrong. Try again, and tell an administrator if it keeps happening." twice; "Cannot reach the engine. Check your connection and try again." (no text holds `sk-secret`) |
| E20 | 422 `OPERATION_REFUSED` reason `not_url`; `credentials`; `path`; `loopback`; `link_local`; `metadata`; `private`; `service_name`; `ipv6`; `no_key_needed` | "Enter an origin such as https://api.example.com."; "The origin must not contain a user name or password."; "The origin must be a host only. Put a path in Base path."; "A loopback address is not allowed."; "A link-local address is not allowed."; "A cloud metadata address is not allowed."; "A private address needs Local origin ticked."; "That host name belongs to an internal service."; "An IPv6 address is not supported. Use a host name."; "This provider needs no key." |

## Names rows (`N`, `names.test.ts`, `llm-sources.test.ts`)

- **N1 `LLM_NAMES`** (27 keys; each `key = value` below is present; an extra key is allowed): heading = Models; providersHeading = Providers; registerForm = Register provider; providerId = Provider id; kind = Kind; origin = Origin; basePath = Base path; basePathHint = Optional. Some providers serve under a path, for example /api for OpenRouter, /openai for Groq or /zen for OpenCode Zen.; region = Region; local = Local origin (http or a private address); noKey = No key needed (local Ollama); chooseKind = Choose a kind; registered = Provider registered. Open it to store its key.; providerPanel = Provider {id}; keyForm = Provider key; apiKey = API key; headerName = Header name; headerNameHint = Leave empty for the usual header: x-api-key for Anthropic, a bearer token for the others.; storeKey = Store key; rotateKey = Rotate key; keyStored = A key is stored (version {n}).; noKeyStored = No key stored.; noKeyNeeded = No key needed.; keyDone = Key stored.; keyRotated = Key rotated.; providerMissing = No provider has that id.; openProfiles = Open profiles
- **N2** no value but `heading` is one of Home, Users, Roles and teams, Group mappings, Audit log, Tool servers, Grants, Policies, Flows, Runs, Models; none holds "Ursitoare".
- **N3 feature file** `web/src/features/68-admin-models.tsx` holds `id: "admin-models"`, `path: "/admin/models"`, `navLabel: "Models"`, `capability: "edit_profile"`, `registerLlmMessages()` and `<ModelsPage />`.
- **N4 sources**: `ModelsPage.tsx` holds `/admin/models/profiles`, `LLM_NAMES["openProfiles"]`, `useSession(` and `PageHeader`; `ProvidersSection.tsx` holds `<Section`, `<DataTable`, `<Form` and `<Field`; no `.tsx` of the folder holds `disabled=`; `ProviderPanel.tsx` holds `type="password"`, `autoComplete="off"` and `ref=` and no `value=` on the key input; every file of `web/src/llm/` holds none of `localStorage`, `sessionStorage`, `console.`, `dangerouslySetInnerHTML`, `style=`; `findInlineStyleUse`, `findPaletteUtilities`, `findCssImports`, `findBannedImports` and `findRawColours` give `[]` on each `.tsx`; no `.tsx` of `web/src/llm/` imports a `.css` file.
