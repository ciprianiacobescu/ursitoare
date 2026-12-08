## MODIFIED Requirements

### Requirement: RegistryCatalogue answers the Catalogue interface from a snapshot
`registryCatalogue(blocks, roles, extras?)` SHALL answer `block` and `role` from its arguments with exact-key lookups and return copies, and `loadRegistryCatalogue(pool, ctx, extension?)` SHALL read one tenant's block versions and roles, and the profile references the extension answers, in one tenant transaction and return such a catalogue; `modelProfile` SHALL answer `{ ref }` for a ref in `extras.profileRefs` (a ref without `@` also when `<ref>@production` is) and `undefined` otherwise, always so with no extras; `delegateTarget` and `flow` SHALL answer `undefined`.

#### Scenario: Lookups answer exactly
- **WHEN** `registryCatalogue` gets the stored versions of I and M (with its binding) and the roles `["author", "tenant_admin"]`; `block` gets `invoices.get@1`, `mail.send@1`, `docs.fetch@1`, `invoices.get`, `INVOICES.GET@1`, `__proto__`, `constructor`, `toString`, `""` and 42; `role` gets `author`, `finance-approver` and `__proto__`; the caller changes a returned definition and asks again; `modelProfile("default")`, `delegateTarget("n8n", "sync-crm")`, `flow("notify-customer", 1)`, `blockRefs()` and `roleNames()` are called
- **THEN** the first two `block` calls give the normalised definitions of I and M (no `binding` key) and the other eight `undefined`; `role` gives `{ name: "author" }` and then `undefined` twice; the second answer equals the normalised definition; the three other lookups give `undefined`; `blockRefs()` is `["invoices.get@1", "mail.send@1"]` and `roleNames()` is `["author", "tenant_admin"]`

#### Scenario: A load reads one tenant and stays fixed
- **WHEN** A holds I, D and M, B holds M-B, and `loadRegistryCatalogue(db.appPool, a)` and `(db.appPool, b)` run; A then imports X as `pay.run@1`; the first catalogue is asked again and A is loaded anew; tenant C is loaded
- **THEN** A's catalogue knows `docs.fetch@1`, `invoices.get@1` and `mail.send@1` (normalised, no binding), not `pay.run@1`, and `role("author")` is `{ name: "author" }`; B's knows only `mail.send@1` with M-B's description; the first catalogue still does not know `pay.run@1` while the new load does; C's has no block and `roleNames()` is `["approver", "auditor", "author", "tenant_admin"]`; `block(ref)` returns at once, not a promise

#### Scenario: Fed profile references answer modelProfile and a failing extension rejects the load
- **WHEN** rows K1 to K5 of `test-plan.md` § Catalogue rows run
- **THEN** K1 answers `{ ref }` for `invoice-extract@production`, `invoice-extract` and `fast@candidate` and `undefined` for the other eight asked values; K2 (no extras, and an empty list) answers `undefined` to all eleven; K3 keeps answering after the caller empties its array; K4 runs the extension in each tenant's transaction (A knows `fast`, B only `fast@candidate`, `role("author")` still answers); K5 rejects with the extension's error
