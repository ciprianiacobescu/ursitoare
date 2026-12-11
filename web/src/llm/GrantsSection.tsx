import { useEffect, useId, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { Link } from "react-router";

import { browserSession } from "../auth/browser-session.ts";
import { useSession } from "../auth/use-session.ts";
import { ErrorPanel } from "../kit/ErrorPanel.tsx";
import { DataTable } from "../kit/data/DataTable.tsx";
import type { CursorList, CursorListState } from "../kit/data/cursor-list.ts";
import type { DataTableSpec } from "../kit/data/data-table.ts";
import { Field } from "../kit/data/Field.tsx";
import { Form } from "../kit/data/Form.tsx";
import { FORM_ERROR_KEY, mapEnvelopeErrors } from "../kit/data/form-errors.ts";
import type { FormErrors } from "../kit/data/form-errors.ts";
import { Section } from "../kit/layout/Section.tsx";
import { actionState } from "../tools/pages.ts";
import type { ActionPhase } from "../tools/pages.ts";
import {
  createAliasGrant,
  grantBody,
  grantRows,
  loadAliasGrants,
  revokeAliasGrant,
  waitingCount,
  waitingText,
} from "./grants.ts";
import type { AliasGrantView } from "./grants.ts";
import { LLM_NAMES, llmErrorMessage } from "./messages.ts";
import { LLM_TABLES, canManageGrants } from "./pages.ts";

const TABLE: DataTableSpec = LLM_TABLES["grants"] ?? {
  caption: "Alias grant list",
  columns: [{ key: "grant", header: "Grant", rowHeader: true }],
  emptyTitle: "No alias grants",
};

const GRANT_FIELDS: readonly string[] = ["role", "userId", "modelAlias"];

type GrantRow = ReturnType<typeof grantRows>[number];
type SubjectKind = "role" | "user";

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

function errorFields(error: unknown): FormErrors {
  const mapped = mapEnvelopeErrors(error, GRANT_FIELDS);
  if (!Object.hasOwn(mapped, FORM_ERROR_KEY)) return mapped;
  return { ...mapped, [FORM_ERROR_KEY]: llmErrorMessage(error) };
}

function GrantForm(props: { onChanged: () => void }): ReactNode {
  const idPrefix = useId();
  const [kind, setKind] = useState<SubjectKind>("role");
  const [role, setRole] = useState("");
  const [userId, setUserId] = useState("");
  const [modelAlias, setModelAlias] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});
  const [action, setAction] = useState<ActionPhase>({ phase: "idle" });

  const actionView = actionState(action);
  const busy = action.phase === "busy";

  const submit = (): void => {
    if (busy) return;
    const checked = grantBody({ kind, role, userId, modelAlias });
    if (!checked.ok) {
      setErrors({ [checked.field]: checked.message });
      return;
    }
    setErrors({});
    setAction({ phase: "busy" });
    void (async () => {
      try {
        await createAliasGrant(browserSession.api, checked.body, crypto.randomUUID());
        setRole("");
        setUserId("");
        setModelAlias("");
        setAction({ phase: "done", text: label("grantCreated") });
        props.onChanged();
      } catch (error) {
        setErrors(errorFields(error));
        setAction({ phase: "idle" });
      }
    })();
  };

  return (
    <>
      <Form
        label={label("createGrant")}
        submitLabel={label("createGrant")}
        fields={GRANT_FIELDS}
        errors={errors}
        busy={busy}
        onSubmit={submit}
      >
        <Field idPrefix={idPrefix} name="kind" label={label("grantTo")}>
          {(control) => (
            <select
              {...control}
              className="ui-input"
              value={kind}
              onChange={(event) => setKind(event.target.value === "user" ? "user" : "role")}
            >
              <option value="role">{label("roleField")}</option>
              <option value="user">{label("userField")}</option>
            </select>
          )}
        </Field>
        {kind === "role" ? (
          <Field
            idPrefix={idPrefix}
            name="role"
            label={label("roleField")}
            hint={label("roleHint")}
            error={errors["role"] ?? null}
          >
            {(control) => (
              <input
                {...control}
                className="ui-input"
                type="text"
                value={role}
                onChange={(event) => setRole(event.target.value)}
              />
            )}
          </Field>
        ) : (
          <Field
            idPrefix={idPrefix}
            name="userId"
            label={label("userField")}
            hint={label("userHint")}
            error={errors["userId"] ?? null}
          >
            {(control) => (
              <input
                {...control}
                className="ui-input"
                type="text"
                value={userId}
                onChange={(event) => setUserId(event.target.value)}
              />
            )}
          </Field>
        )}
        <Field
          idPrefix={idPrefix}
          name="modelAlias"
          label={label("grantAlias")}
          hint={label("grantAliasHint")}
          error={errors["modelAlias"] ?? null}
        >
          {(control) => (
            <input
              {...control}
              className="ui-input"
              type="text"
              value={modelAlias}
              onChange={(event) => setModelAlias(event.target.value)}
            />
          )}
        </Field>
      </Form>
      {actionView.status === null ? null : (
        <p role={actionView.status.role}>{actionView.status.text}</p>
      )}
    </>
  );
}

export function GrantsSection(): ReactNode {
  const idPrefix = useId();
  const session = useSession();
  const canManage =
    session !== null && session.status === "ready"
      ? canManageGrants(session.me.capabilities)
      : false;

  const [items, setItems] = useState<readonly AliasGrantView[]>([]);
  const [listError, setListError] = useState<unknown>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [action, setAction] = useState<ActionPhase>({ phase: "idle" });

  useEffect(() => {
    if (!canManage) return undefined;
    const controller = new AbortController();
    setListError(null);
    void loadAliasGrants(browserSession.api, controller.signal).then(
      (list) => {
        if (controller.signal.aborted) return;
        setItems(list);
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        setListError(error);
      },
    );
    return () => {
      controller.abort();
    };
  }, [canManage, reloadKey]);

  const rows = useMemo(() => grantRows(items), [items]);
  const list = useMemo(() => loadedList(rows), [rows]);
  const actionView = actionState(action);
  const busy = action.phase === "busy";

  const descriptionId = (id: string): string => `${idPrefix}-grant-${id}`;

  const reload = (): void => {
    setReloadKey((current) => current + 1);
  };

  const revoke = (id: string): void => {
    if (busy) return;
    setAction({ phase: "busy" });
    void (async () => {
      try {
        await revokeAliasGrant(browserSession.api, id);
        setAction({ phase: "done", text: label("grantRevoked") });
        reload();
      } catch (error) {
        setAction({ phase: "failed", text: llmErrorMessage(error) });
      }
    })();
  };

  const columns = TABLE.columns.map((column) => ({
    ...column,
    cell: (row: GrantRow): ReactNode => {
      switch (column.key) {
        case "grant":
          return <span id={descriptionId(row.grant)}>{row.grant}</span>;
        case "subject":
          return row.subject;
        case "modelAlias":
          return row.modelAlias;
        case "state":
          return row.state;
        case "action": {
          const view = items.find((item) => item.id === row.grant);
          if (view === undefined || view.state !== "active") return null;
          return (
            <button
              type="button"
              className="ui-button"
              aria-describedby={descriptionId(row.grant)}
              onClick={() => revoke(row.grant)}
            >
              {label("revoke")}
            </button>
          );
        }
        default:
          return null;
      }
    },
  }));

  if (!canManage) return null;

  return (
    <Section title={label("grantsHeading")}>
      {listError === null ? (
        <DataTable
          caption={TABLE.caption}
          captionDisplay="hidden"
          columns={columns}
          list={list}
          rowKey={(row) => row.grant}
          {...(TABLE.emptyTitle === undefined ? {} : { emptyTitle: TABLE.emptyTitle })}
          {...(TABLE.emptyDescription === undefined
            ? {}
            : { emptyDescription: TABLE.emptyDescription })}
        />
      ) : (
        <ErrorPanel error={listError} />
      )}
      <p>{waitingText(waitingCount(items))}</p>
      {actionView.status === null ? null : (
        <p role={actionView.status.role}>{actionView.status.text}</p>
      )}
      <p>{LLM_NAMES["grantNote"] ?? "A grant takes effect at the next policy deploy."}</p>
      <p>
        <Link to="/admin/policies">{label("openPolicies")}</Link>
      </p>
      <GrantForm onChanged={reload} />
    </Section>
  );
}
