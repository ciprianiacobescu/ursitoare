import { useId, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { Link } from "react-router";

import { browserSession } from "../auth/browser-session.ts";
import { ErrorPanel } from "../kit/ErrorPanel.tsx";
import { DataTable } from "../kit/data/DataTable.tsx";
import type { CursorList, CursorListState } from "../kit/data/cursor-list.ts";
import { Field } from "../kit/data/Field.tsx";
import { Form } from "../kit/data/Form.tsx";
import { FORM_ERROR_KEY, mapEnvelopeErrors } from "../kit/data/form-errors.ts";
import type { FormErrors } from "../kit/data/form-errors.ts";
import { Section } from "../kit/layout/Section.tsx";
import type { DataTableSpec } from "../kit/data/data-table.ts";
import { actionState } from "../tools/pages.ts";
import type { ActionPhase } from "../tools/pages.ts";
import { LLM_NAMES, llmErrorMessage } from "./messages.ts";
import { LLM_TABLES } from "./pages.ts";
import { PROVIDER_KINDS, providerBody, providerRows, registerProvider } from "./providers.ts";
import type { ProviderDraft, ProviderKind, ProviderView } from "./providers.ts";

const TABLE: DataTableSpec = LLM_TABLES["providers"] ?? {
  caption: "Provider list",
  columns: [{ key: "provider", header: "Provider", rowHeader: true }],
  emptyTitle: "No providers",
};

const REGISTER_FIELDS: readonly string[] = ["id", "kind", "origin", "basePath", "region"];

type ProviderRow = ReturnType<typeof providerRows>[number];

function label(key: string): string {
  return LLM_NAMES[key] ?? key;
}

function loadedList<T>(items: readonly T[]): CursorList<T> {
  const state: CursorListState<T> = { status: "loaded", items, nextCursor: null, error: null };
  return {
    getState: () => state,
    subscribe: (listener) => {
      listener();
      return () => undefined;
    },
    load: () => Promise.resolve(),
    loadMore: () => Promise.resolve(),
    retry: () => Promise.resolve(),
    reset: () => undefined,
  };
}

export function ProvidersSection(props: {
  providers: readonly ProviderView[];
  error: unknown;
  canManage: boolean;
  onChanged: () => void;
}): ReactNode {
  const idPrefix = useId();
  const [id, setId] = useState("");
  const [kind, setKind] = useState<ProviderKind | "">("");
  const [origin, setOrigin] = useState("");
  const [basePath, setBasePath] = useState("");
  const [region, setRegion] = useState("");
  const [local, setLocal] = useState(false);
  const [noKeyNeeded, setNoKeyNeeded] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});
  const [action, setAction] = useState<ActionPhase>({ phase: "idle" });

  const rows = useMemo(() => providerRows(props.providers), [props.providers]);
  const list = useMemo(() => loadedList(rows), [rows]);
  const actionView = actionState(action);
  const busy = action.phase === "busy";

  const columns = TABLE.columns.map((column) => ({
    ...column,
    cell: (row: ProviderRow): ReactNode => {
      switch (column.key) {
        case "provider":
          return <Link to={`?provider=${row.id}`}>{row.id}</Link>;
        case "kind":
          return row.kind;
        case "origin":
          return row.origin;
        case "region":
          return row.region;
        case "state":
          return row.state;
        case "key":
          return row.key;
        default:
          return null;
      }
    },
  }));

  const submit = (): void => {
    if (busy) return;
    const draft: ProviderDraft = { id, kind, origin, basePath, region, local, noKeyNeeded };
    const checked = providerBody(draft);
    if (!checked.ok) {
      setErrors({ [checked.field]: checked.message });
      return;
    }
    setErrors({});
    setAction({ phase: "busy" });
    void (async () => {
      try {
        await registerProvider(browserSession.api, checked.body, crypto.randomUUID());
        setAction({ phase: "done", text: label("registered") });
        props.onChanged();
      } catch (error) {
        const mapped = mapEnvelopeErrors(error, REGISTER_FIELDS);
        const next: Record<string, string> = { ...mapped };
        if (Object.hasOwn(mapped, FORM_ERROR_KEY)) {
          next[FORM_ERROR_KEY] = llmErrorMessage(error);
        }
        setErrors(next);
        setAction({ phase: "idle" });
      }
    })();
  };

  return (
    <Section title={label("providersHeading")}>
      {props.error === null ? (
        <DataTable
          caption={TABLE.caption}
          captionDisplay="hidden"
          columns={columns}
          list={list}
          rowKey={(row) => row.id}
          {...(TABLE.emptyTitle === undefined ? {} : { emptyTitle: TABLE.emptyTitle })}
          {...(TABLE.emptyDescription === undefined
            ? {}
            : { emptyDescription: TABLE.emptyDescription })}
        />
      ) : (
        <ErrorPanel error={props.error} />
      )}
      {actionView.status === null ? null : (
        <p role={actionView.status.role}>{actionView.status.text}</p>
      )}
      {props.canManage ? (
        <Form
          label={label("registerForm")}
          submitLabel={label("registerForm")}
          fields={REGISTER_FIELDS}
          errors={errors}
          busy={busy}
          onSubmit={submit}
        >
          <Field
            idPrefix={idPrefix}
            name="id"
            label={label("providerId")}
            error={errors["id"] ?? null}
          >
            {(control) => (
              <input
                {...control}
                className="ui-input"
                type="text"
                value={id}
                onChange={(event) => setId(event.target.value)}
              />
            )}
          </Field>
          <Field
            idPrefix={idPrefix}
            name="kind"
            label={label("kind")}
            error={errors["kind"] ?? null}
          >
            {(control) => (
              <select
                {...control}
                className="ui-input"
                value={kind}
                onChange={(event) => setKind(event.target.value as ProviderKind | "")}
              >
                <option value="">{label("chooseKind")}</option>
                {PROVIDER_KINDS.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field
            idPrefix={idPrefix}
            name="origin"
            label={label("origin")}
            error={errors["origin"] ?? null}
          >
            {(control) => (
              <input
                {...control}
                className="ui-input"
                type="text"
                value={origin}
                onChange={(event) => setOrigin(event.target.value)}
              />
            )}
          </Field>
          <Field
            idPrefix={idPrefix}
            name="basePath"
            label={label("basePath")}
            hint={label("basePathHint")}
            error={errors["basePath"] ?? null}
          >
            {(control) => (
              <input
                {...control}
                className="ui-input"
                type="text"
                value={basePath}
                onChange={(event) => setBasePath(event.target.value)}
              />
            )}
          </Field>
          <Field
            idPrefix={idPrefix}
            name="region"
            label={label("region")}
            error={errors["region"] ?? null}
          >
            {(control) => (
              <input
                {...control}
                className="ui-input"
                type="text"
                value={region}
                onChange={(event) => setRegion(event.target.value)}
              />
            )}
          </Field>
          <label className="tools-checkbox">
            <input
              type="checkbox"
              checked={local}
              onChange={(event) => setLocal(event.target.checked)}
            />
            {label("local")}
          </label>
          {kind === "ollama" ? (
            <label className="tools-checkbox">
              <input
                type="checkbox"
                checked={noKeyNeeded}
                onChange={(event) => setNoKeyNeeded(event.target.checked)}
              />
              {label("noKey")}
            </label>
          ) : null}
        </Form>
      ) : null}
    </Section>
  );
}
