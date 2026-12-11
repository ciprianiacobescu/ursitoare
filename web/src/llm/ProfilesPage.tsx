import { useEffect, useId, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { Link, useLocation } from "react-router";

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
import { PAGE_WIDTHS } from "../kit/layout/layout.ts";
import { PageHeader } from "../kit/layout/PageHeader.tsx";
import { Section } from "../kit/layout/Section.tsx";
import { actionState } from "../tools/pages.ts";
import type { ActionPhase } from "../tools/pages.ts";
import { cn } from "../ui/cn.ts";
import { PendingSection } from "./PendingSection.tsx";
import { ProfilePanel } from "./ProfilePanel.tsx";
import { LLM_NAMES, llmErrorMessage } from "./messages.ts";
import { loadModels } from "./models.ts";
import type { ModelAliasView } from "./models.ts";
import { LLM_TABLES, LLM_TITLES, flowFromSearch, profileFromSearch, profilesAccess } from "./pages.ts";
import {
  loadProfiles,
  newProfileCheck,
  profileRows,
  saveProfileVersion,
  versionBody,
} from "./profiles.ts";
import type { ProfileSummary, VersionDraft } from "./profiles.ts";

const TABLE: DataTableSpec = LLM_TABLES["profiles"] ?? {
  caption: "Profile list",
  columns: [{ key: "profile", header: "Profile", rowHeader: true }],
  emptyTitle: "No profiles yet",
};

const NEW_FIELDS: readonly string[] = [
  "profileName",
  "modelAlias",
  "temperature",
  "maxTokens",
  "schemaRetries",
  "onJournalMismatch",
  "notes",
];

const OPEN_MODELS = LLM_NAMES["openModels"] ?? "Open models";

type ProfileRow = ReturnType<typeof profileRows>[number];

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

function NewProfileForm(props: {
  profiles: readonly ProfileSummary[];
  models: readonly ModelAliasView[];
  onChanged: () => void;
}): ReactNode {
  const idPrefix = useId();
  const [name, setName] = useState("");
  const [modelAlias, setModelAlias] = useState("");
  const [temperature, setTemperature] = useState("");
  const [maxTokens, setMaxTokens] = useState("");
  const [schemaRetries, setSchemaRetries] = useState("");
  const [mismatch, setMismatch] = useState<"" | "fail" | "live">("");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});
  const [action, setAction] = useState<ActionPhase>({ phase: "idle" });

  const actionView = actionState(action);
  const busy = action.phase === "busy";

  const submit = (): void => {
    if (busy) return;
    const checkedName = newProfileCheck(name, props.profiles);
    if (!checkedName.ok) {
      setErrors({ profileName: checkedName.message });
      return;
    }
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
    setAction({ phase: "busy" });
    void (async () => {
      try {
        const version = await saveProfileVersion(
          browserSession.api,
          checkedName.name,
          checked.body,
          crypto.randomUUID(),
        );
        setAction({
          phase: "done",
          text: label("profileCreated")
            .replace("{name}", checkedName.name)
            .replace("{n}", String(version)),
        });
        setName("");
        setModelAlias("");
        setTemperature("");
        setMaxTokens("");
        setSchemaRetries("");
        setMismatch("");
        setNotes("");
        props.onChanged();
      } catch (error) {
        setErrors(errorFields(error, NEW_FIELDS));
        setAction({ phase: "idle" });
      }
    })();
  };

  return (
    <>
      <Form
        label={label("newProfile")}
        submitLabel={label("newProfile")}
        fields={NEW_FIELDS}
        errors={errors}
        busy={busy}
        onSubmit={submit}
      >
        <Field
          idPrefix={idPrefix}
          name="profileName"
          label={label("profileName")}
          error={errors["profileName"] ?? null}
        >
          {(control) => (
            <input
              {...control}
              className="ui-input"
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          )}
        </Field>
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
      {actionView.status === null ? null : (
        <p role={actionView.status.role}>{actionView.status.text}</p>
      )}
    </>
  );
}

export function ProfilesPage(): ReactNode {
  const location = useLocation();
  const session = useSession();
  const selectedName = profileFromSearch(location.search);
  const initialFlow = flowFromSearch(location.search);

  const [profiles, setProfiles] = useState<readonly ProfileSummary[]>([]);
  const [models, setModels] = useState<readonly ModelAliasView[]>([]);
  const [listError, setListError] = useState<unknown>(null);
  const [loaded, setLoaded] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const previous = document.title;
    document.title = LLM_TITLES.profiles;
    return () => {
      document.title = previous;
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setListError(null);
    void Promise.all([
      loadProfiles(browserSession.api, controller.signal),
      loadModels(browserSession.api, controller.signal),
    ]).then(
      ([nextProfiles, nextModels]) => {
        if (controller.signal.aborted) return;
        setProfiles(nextProfiles);
        setModels(nextModels);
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
  }, [reloadKey]);

  const access =
    session !== null && session.status === "ready"
      ? profilesAccess(session.me.capabilities)
      : null;
  const canEdit = access?.editProfiles ?? false;
  const canReadFlows = access?.readFlows ?? false;
  const canConfirm = access?.confirm ?? false;

  const rows = useMemo(() => profileRows(profiles), [profiles]);
  const list = useMemo(() => loadedList(rows), [rows]);
  const missing = loaded && listError === null && selectedName !== null && !profiles.some((item) => item.name === selectedName);
  const onChanged = (): void => {
    setReloadKey((current) => current + 1);
  };

  const columns = TABLE.columns.map((column) => ({
    ...column,
    cell: (row: ProfileRow): ReactNode => {
      switch (column.key) {
        case "profile":
          return <Link to={`?profile=${row.profile}`}>{row.profile}</Link>;
        case "aliases":
          return row.aliases;
        case "latest":
          return row.latest;
        default:
          return null;
      }
    },
  }));

  return (
    <div className={cn("tools-page", PAGE_WIDTHS.list)}>
      <PageHeader title={label("profilesHeading")} />
      <p>
        <Link to="/admin/models">{OPEN_MODELS}</Link>
      </p>
      <Section title={label("savedProfiles")}>
        {listError === null ? (
          <DataTable
            caption={TABLE.caption}
            captionDisplay="hidden"
            columns={columns}
            list={list}
            rowKey={(row) => row.profile}
            {...(TABLE.emptyTitle === undefined ? {} : { emptyTitle: TABLE.emptyTitle })}
            {...(TABLE.emptyDescription === undefined
              ? {}
              : { emptyDescription: TABLE.emptyDescription })}
          />
        ) : (
          <ErrorPanel error={listError} />
        )}
        {canEdit ? (
          <NewProfileForm profiles={profiles} models={models} onChanged={onChanged} />
        ) : null}
      </Section>
      {selectedName === null ? null : (
        <ProfilePanel
          name={selectedName}
          models={models}
          reloadKey={reloadKey}
          canEdit={canEdit}
          onChanged={onChanged}
        />
      )}
      {missing ? <p>{label("profileMissing")}</p> : null}
      {canReadFlows ? (
        <PendingSection
          initialFlow={initialFlow}
          canConfirm={canConfirm}
        />
      ) : null}
    </div>
  );
}
