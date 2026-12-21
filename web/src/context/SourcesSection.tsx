import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Link } from "react-router";

import { browserSession } from "../auth/browser-session.ts";
import { ownerTeamSuggestions } from "../flows/workspace.ts";
import { DataTable } from "../kit/data/DataTable.tsx";
import { Field } from "../kit/data/Field.tsx";
import { Form } from "../kit/data/Form.tsx";
import { FORM_ERROR_KEY } from "../kit/data/form-errors.ts";
import type { FormErrors } from "../kit/data/form-errors.ts";
import type { CursorList, CursorListState } from "../kit/data/cursor-list.ts";
import { Section } from "../kit/layout/Section.tsx";
import { useMyTeams } from "../people/use-names.ts";
import { CONTEXT_NAMES, contextErrorMessage } from "./messages.ts";
import { CONTEXT_TABLES } from "./pages.ts";
import { checkRegisterForm, loadContextSources, registerContextSource, sourceRows } from "./sources.ts";
import type { ContextSourceRow, DataClass, SourceTableRow } from "./sources.ts";

const FORM_FIELDS = ["uri", "title", "ownerTeam", "dataClass", "text"] as const;

function label(key: string): string {
  return CONTEXT_NAMES[key] ?? key;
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

export function SourcesSection(props: {
  reloadKey: number;
  onChanged: () => void;
}): ReactNode {
  const idPrefix = useId();
  const [sources, setSources] = useState<readonly ContextSourceRow[]>([]);
  const [listError, setListError] = useState<unknown>(null);
  const [uri, setUri] = useState("");
  const [title, setTitle] = useState("");
  const [ownerTeam, setOwnerTeam] = useState("");
  const [dataClass, setDataClass] = useState<DataClass>("private");
  const [text, setText] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  const teams = useMyTeams();
  const suggestions = ownerTeamSuggestions(teams ?? []);
  const teamListId = `${idPrefix}-owner-teams`;
  const prefilled = useRef(false);
  const prefill = suggestions.prefill;

  useEffect(() => {
    if (teams === null || prefilled.current) return;
    prefilled.current = true;
    if (prefill !== "") {
      setOwnerTeam((current) => (current === "" ? prefill : current));
    }
  }, [teams, prefill]);

  useEffect(() => {
    let active = true;
    setListError(null);
    void loadContextSources(browserSession.api).then(
      (list) => {
        if (active) setSources(list);
      },
      (error: unknown) => {
        if (active) setListError(error);
      },
    );
    return () => {
      active = false;
    };
  }, [props.reloadKey]);

  const rows = useMemo(() => sourceRows(sources), [sources]);
  const list = useMemo(() => loadedList(rows), [rows]);

  const columns = CONTEXT_TABLES.sources.columns.map((column) => ({
    key: column.key,
    header: column.header,
    cell: (row: SourceTableRow): ReactNode => {
      switch (column.key) {
        case "source":
          return <Link to={`?source=${row.id}`}>{row.source}</Link>;
        case "title":
          return row.title;
        case "team":
          return row.team;
        case "dataClass":
          return row.dataClass;
        case "version":
          return row.version;
        case "state":
          return row.state;
        default:
          return null;
      }
    },
  }));

  const submit = (): void => {
    if (busy) return;
    setStatus(null);
    setErrors({});
    const checked = checkRegisterForm({ uri, title, ownerTeam, dataClass, text });
    if (!checked.ok) {
      setErrors(checked.fields);
      return;
    }
    setBusy(true);
    void (async () => {
      try {
        await registerContextSource(browserSession.api, checked.body, crypto.randomUUID());
        setStatus(label("registered"));
        setUri("");
        setTitle("");
        setOwnerTeam(suggestions.prefill);
        setDataClass("private");
        setText("");
        props.onChanged();
      } catch (error) {
        setErrors({ [FORM_ERROR_KEY]: contextErrorMessage(error) });
      } finally {
        setBusy(false);
      }
    })();
  };

  return (
    <Section title={label("sourcesHeading")}>
      {listError === null ? (
        <DataTable
          caption={CONTEXT_TABLES.sources.caption}
          captionDisplay="hidden"
          columns={columns}
          list={list}
          rowKey={(row) => row.id}
          {...(CONTEXT_TABLES.sources.emptyTitle === undefined
            ? {}
            : { emptyTitle: CONTEXT_TABLES.sources.emptyTitle })}
        />
      ) : (
        <p className="tools-feedback" role="alert">
          {contextErrorMessage(listError)}
        </p>
      )}
      {status === null ? null : (
        <p className="tools-feedback" role="status">
          {status}
        </p>
      )}
      <Form
        label={label("registerForm")}
        submitLabel={label("registerSubmit")}
        fields={FORM_FIELDS}
        errors={errors}
        busy={busy}
        onSubmit={submit}
      >
        <Field
          idPrefix={idPrefix}
          name="uri"
          label={label("uri")}
          hint={label("uriHint")}
          error={errors["uri"] ?? null}
        >
          {(control) => (
            <input
              {...control}
              className="ui-input"
              type="text"
              value={uri}
              onChange={(event) => setUri(event.target.value)}
            />
          )}
        </Field>
        <Field
          idPrefix={idPrefix}
          name="title"
          label={label("title")}
          error={errors["title"] ?? null}
        >
          {(control) => (
            <input
              {...control}
              className="ui-input"
              type="text"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
          )}
        </Field>
        <Field
          idPrefix={idPrefix}
          name="ownerTeam"
          label={label("ownerTeam")}
          error={errors["ownerTeam"] ?? null}
        >
          {(control) => (
            <>
              <input
                {...control}
                className="ui-input"
                type="text"
                role="textbox"
                list={teamListId}
                value={ownerTeam}
                onChange={(event) => setOwnerTeam(event.target.value)}
              />
              <datalist id={teamListId}>
                {suggestions.options.map((team) => (
                  <option key={team} value={team} />
                ))}
              </datalist>
            </>
          )}
        </Field>
        <Field
          idPrefix={idPrefix}
          name="dataClass"
          label={label("dataClass")}
          error={errors["dataClass"] ?? null}
        >
          {(control) => (
            <select
              {...control}
              className="ui-input"
              value={dataClass}
              onChange={(event) => setDataClass(event.target.value as DataClass)}
            >
              <option value="private">{label("private")}</option>
              <option value="public">{label("public")}</option>
            </select>
          )}
        </Field>
        <Field
          idPrefix={idPrefix}
          name="text"
          label={label("text")}
          error={errors["text"] ?? null}
        >
          {(control) => (
            <textarea
              {...control}
              className="ui-input"
              value={text}
              onChange={(event) => setText(event.target.value)}
            />
          )}
        </Field>
      </Form>
    </Section>
  );
}
