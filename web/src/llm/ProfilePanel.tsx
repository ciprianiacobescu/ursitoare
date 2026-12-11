import { useEffect, useId, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { Link } from "react-router";

import { browserSession } from "../auth/browser-session.ts";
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
import { LLM_NAMES, llmErrorMessage } from "./messages.ts";
import { moveLines } from "./models.ts";
import type { ModelAliasView, MoveResultView } from "./models.ts";
import { LLM_TABLES, reviewHref } from "./pages.ts";
import {
  aliasMoveBody,
  confirmNotes,
  loadProfile,
  moveProfileAlias,
  profileMoveText,
  saveProfileVersion,
  versionBody,
  versionRows,
} from "./profiles.ts";
import type { ProfileDetail, VersionDraft } from "./profiles.ts";

const TABLE: DataTableSpec = LLM_TABLES["versions"] ?? {
  caption: "Profile versions",
  columns: [{ key: "version", header: "Version", rowHeader: true }],
  emptyTitle: "No versions",
};

const SAVE_FIELDS: readonly string[] = [
  "modelAlias",
  "temperature",
  "maxTokens",
  "schemaRetries",
  "onJournalMismatch",
  "notes",
];

const MOVE_FORM = LLM_NAMES["profileMoveForm"] ?? "Move alias";

type VersionRow = ReturnType<typeof versionRows>[number];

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

function errorFields(error: unknown, fields: readonly string[]): FormErrors {
  const mapped = mapEnvelopeErrors(error, fields);
  if (!Object.hasOwn(mapped, FORM_ERROR_KEY)) return mapped;
  return { ...mapped, [FORM_ERROR_KEY]: llmErrorMessage(error) };
}

function latestAlias(detail: ProfileDetail): string {
  let best: ProfileDetail["versions"][number] | undefined;
  for (const version of detail.versions) {
    if (best === undefined || version.version > best.version) best = version;
  }
  return best?.modelAlias ?? "";
}

function SaveVersionForm(props: {
  name: string;
  detail: ProfileDetail;
  models: readonly ModelAliasView[];
  onSuccess: (version: number) => void;
  onChanged: () => void;
}): ReactNode {
  const idPrefix = useId();
  const startingAlias = useMemo(() => latestAlias(props.detail), [props.detail]);
  const [modelAlias, setModelAlias] = useState(startingAlias);
  const [temperature, setTemperature] = useState("");
  const [maxTokens, setMaxTokens] = useState("");
  const [schemaRetries, setSchemaRetries] = useState("");
  const [mismatch, setMismatch] = useState<"" | "fail" | "live">("");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});
  const [busy, setBusy] = useState(false);

  const submit = (): void => {
    if (busy) return;
    const draft: VersionDraft = {
      modelAlias,
      temperature,
      maxTokens,
      schemaRetries,
      onJournalMismatch: mismatch,
      notes,
    };
    const checked = versionBody(draft);
    if (!checked.ok) {
      setErrors({ [checked.field]: checked.message });
      return;
    }
    setErrors({});
    setBusy(true);
    void (async () => {
      try {
        const version = await saveProfileVersion(
          browserSession.api,
          props.name,
          checked.body,
          crypto.randomUUID(),
        );
        setTemperature("");
        setMaxTokens("");
        setSchemaRetries("");
        setMismatch("");
        setNotes("");
        props.onSuccess(version);
        props.onChanged();
      } catch (error) {
        setErrors(errorFields(error, SAVE_FIELDS));
      } finally {
        setBusy(false);
      }
    })();
  };

  return (
    <Form
      label={label("saveVersion")}
      submitLabel={label("saveVersion")}
      fields={SAVE_FIELDS}
      errors={errors}
      busy={busy}
      onSubmit={submit}
    >
      <Field
        idPrefix={idPrefix}
        name="modelAlias"
        label={label("profileModelAlias")}
        error={errors["modelAlias"] ?? null}
      >
        {(control) => (
          <select
            {...control}
            className="ui-input"
            value={modelAlias}
            onChange={(event) => setModelAlias(event.target.value)}
          >
            <option value="">{label("chooseModelAlias")}</option>
            {props.models.map((model) => (
              <option key={model.alias} value={model.alias}>
                {model.alias}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field
        idPrefix={idPrefix}
        name="temperature"
        label={label("temperature")}
        error={errors["temperature"] ?? null}
      >
        {(control) => (
          <input
            {...control}
            className="ui-input"
            type="text"
            value={temperature}
            onChange={(event) => setTemperature(event.target.value)}
          />
        )}
      </Field>
      <Field
        idPrefix={idPrefix}
        name="maxTokens"
        label={label("maxTokens")}
        error={errors["maxTokens"] ?? null}
      >
        {(control) => (
          <input
            {...control}
            className="ui-input"
            type="text"
            value={maxTokens}
            onChange={(event) => setMaxTokens(event.target.value)}
          />
        )}
      </Field>
      <Field
        idPrefix={idPrefix}
        name="schemaRetries"
        label={label("schemaRetries")}
        error={errors["schemaRetries"] ?? null}
      >
        {(control) => (
          <input
            {...control}
            className="ui-input"
            type="text"
            value={schemaRetries}
            onChange={(event) => setSchemaRetries(event.target.value)}
          />
        )}
      </Field>
      <Field
        idPrefix={idPrefix}
        name="onJournalMismatch"
        label={label("journalMismatch")}
        error={errors["onJournalMismatch"] ?? null}
      >
        {(control) => (
          <select
            {...control}
            className="ui-input"
            value={mismatch}
            onChange={(event) => setMismatch(event.target.value as "" | "fail" | "live")}
          >
            <option value="">{label("mismatchDefault")}</option>
            <option value="fail">{label("mismatchFail")}</option>
            <option value="live">{label("mismatchLive")}</option>
          </select>
        )}
      </Field>
      <Field
        idPrefix={idPrefix}
        name="notes"
        label={label("notes")}
        error={errors["notes"] ?? null}
      >
        {(control) => (
          <input
            {...control}
            className="ui-input"
            type="text"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
          />
        )}
      </Field>
    </Form>
  );
}

function MoveAliasForm(props: {
  name: string;
  onMoved: (result: MoveResultView) => void;
  onChanged: () => void;
}): ReactNode {
  const idPrefix = useId();
  const [alias, setAlias] = useState("");
  const [version, setVersion] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});
  const [busy, setBusy] = useState(false);

  const submit = (): void => {
    if (busy) return;
    const checked = aliasMoveBody({ alias, version });
    if (!checked.ok) {
      setErrors({ [checked.field]: checked.message });
      return;
    }
    setErrors({});
    setBusy(true);
    void (async () => {
      try {
        const result = await moveProfileAlias(
          browserSession.api,
          props.name,
          checked.alias,
          checked.body,
          crypto.randomUUID(),
        );
        props.onMoved(result);
        props.onChanged();
      } catch (error) {
        setErrors(errorFields(error, ["alias", "version"]));
      } finally {
        setBusy(false);
      }
    })();
  };

  return (
    <Form
      label={MOVE_FORM}
      submitLabel={MOVE_FORM}
      fields={["alias", "version"]}
      errors={errors}
      busy={busy}
      onSubmit={submit}
    >
      <Field
        idPrefix={idPrefix}
        name="alias"
        label={label("profileAliasField")}
        error={errors["alias"] ?? null}
      >
        {(control) => (
          <input
            {...control}
            className="ui-input"
            type="text"
            value={alias}
            onChange={(event) => setAlias(event.target.value)}
          />
        )}
      </Field>
      <Field
        idPrefix={idPrefix}
        name="version"
        label={label("profileVersionField")}
        error={errors["version"] ?? null}
      >
        {(control) => (
          <input
            {...control}
            className="ui-input"
            type="text"
            value={version}
            onChange={(event) => setVersion(event.target.value)}
          />
        )}
      </Field>
    </Form>
  );
}

export function ProfilePanel(props: {
  name: string;
  models: readonly ModelAliasView[];
  reloadKey: number;
  canEdit: boolean;
  onChanged: () => void;
}): ReactNode {
  const [detail, setDetail] = useState<ProfileDetail | null>(null);
  const [listError, setListError] = useState<unknown>(null);
  const [loaded, setLoaded] = useState(false);
  const [result, setResult] = useState<MoveResultView | null>(null);
  const [action, setAction] = useState<ActionPhase>({ phase: "idle" });

  useEffect(() => {
    const controller = new AbortController();
    setListError(null);
    void loadProfile(browserSession.api, props.name, controller.signal).then(
      (next) => {
        if (controller.signal.aborted) return;
        setDetail(next);
        setLoaded(true);
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        setLoaded(true);
        setListError(error);
      },
    );
    return () => {
      controller.abort();
    };
  }, [props.name, props.reloadKey]);

  const rows = useMemo(() => (detail === null ? [] : versionRows(detail)), [detail]);
  const list = useMemo(() => loadedList(rows), [rows]);
  const actionView = actionState(action);
  const title = label("profilePanel").replace("{name}", props.name);

  const columns = TABLE.columns.map((column) => ({
    ...column,
    cell: (row: VersionRow): ReactNode => {
      switch (column.key) {
        case "version":
          return row.version;
        case "modelAlias":
          return row.modelAlias;
        case "params":
          return row.params;
        case "retries":
          return row.retries;
        case "mismatch":
          return row.mismatch;
        case "notes":
          return row.notes;
        default:
          return null;
      }
    },
  }));

  const saved = (version: number): void => {
    setResult(null);
    setAction({
      phase: "done",
      text: label("versionSaved").replace("{n}", String(version)),
    });
  };

  const moved = (next: MoveResultView): void => {
    setResult(next);
    setAction({ phase: "done", text: profileMoveText(next) });
  };

  const notes = result === null ? [] : confirmNotes(result);
  const lines = result === null ? [] : moveLines(result);

  return (
    <Section title={title} headingLevel={3}>
      {listError === null ? (
        <DataTable
          caption={TABLE.caption}
          captionDisplay="hidden"
          columns={columns}
          list={list}
          rowKey={(row) => row.version}
          {...(TABLE.emptyTitle === undefined ? {} : { emptyTitle: TABLE.emptyTitle })}
          {...(TABLE.emptyDescription === undefined
            ? {}
            : { emptyDescription: TABLE.emptyDescription })}
        />
      ) : (
        <ErrorPanel error={listError} />
      )}
      {loaded && detail === null && listError === null ? <p>{label("profileMissing")}</p> : null}
      {props.canEdit && detail !== null ? (
        <SaveVersionForm
          name={props.name}
          detail={detail}
          models={props.models}
          onSuccess={saved}
          onChanged={props.onChanged}
        />
      ) : null}
      {props.canEdit ? (
        <MoveAliasForm name={props.name} onMoved={moved} onChanged={props.onChanged} />
      ) : null}
      {actionView.status === null ? null : (
        <p role={actionView.status.role}>{actionView.status.text}</p>
      )}
      {result === null ? null : (
        <>
          <ul aria-label={label("affected")}>
            {lines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          {notes.map((note) => (
            <div key={note.flowId}>
              <p>{note.text}</p>
              <Link to={reviewHref(props.name, note.flowId)}>
                {label("reviewFlow").replace("{flow}", note.flowId)}
              </Link>
            </div>
          ))}
        </>
      )}
    </Section>
  );
}
