import { useEffect, useId, useMemo, useState } from "react";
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
import {
  addModelVersion,
  aliasRows,
  createModel,
  loadModels,
  modelBody,
  moveBody,
  moveLines,
  moveModel,
  moveText,
  versionDraft,
} from "./models.ts";
import type { ModelAliasView } from "./models.ts";
import type { ProviderView } from "./providers.ts";

const TABLE: DataTableSpec = LLM_TABLES["aliases"] ?? {
  caption: "Model alias list",
  columns: [{ key: "alias", header: "Alias", rowHeader: true }],
  emptyTitle: "No model aliases",
};

const ADD_FIELDS: readonly string[] = [
  "alias",
  "providerId",
  "model",
  "snapshot",
  "inputPrice",
  "outputPrice",
  "currency",
  "retireOn",
];

const VERSION_FIELDS: readonly string[] = [
  "providerId",
  "model",
  "snapshot",
  "inputPrice",
  "outputPrice",
  "currency",
  "retireOn",
];

type AliasRow = ReturnType<typeof aliasRows>[number];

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

function activeProviders(providers: readonly ProviderView[]): readonly ProviderView[] {
  return providers.filter((provider) => provider.state === "active");
}

function errorFields(error: unknown, fields: readonly string[]): FormErrors {
  const mapped = mapEnvelopeErrors(error, fields);
  if (!Object.hasOwn(mapped, FORM_ERROR_KEY)) return mapped;
  return { ...mapped, [FORM_ERROR_KEY]: llmErrorMessage(error) };
}

function ProviderSelect(props: {
  idPrefix: string;
  value: string;
  providers: readonly ProviderView[];
  error: string | null;
  onChange: (value: string) => void;
}): ReactNode {
  return (
    <Field
      idPrefix={props.idPrefix}
      name="providerId"
      label={label("provider")}
      hint={label("regionFromProvider")}
      error={props.error}
    >
      {(control) => (
        <select
          {...control}
          className="ui-input"
          value={props.value}
          onChange={(event) => props.onChange(event.target.value)}
        >
          <option value="">{label("chooseProvider")}</option>
          {activeProviders(props.providers).map((provider) => (
            <option key={provider.id} value={provider.id}>
              {provider.id}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}

function AddAliasForm(props: {
  providers: readonly ProviderView[];
  onChanged: () => void;
}): ReactNode {
  const idPrefix = useId();
  const [aliasName, setAliasName] = useState("");
  const [providerId, setProviderId] = useState("");
  const [model, setModel] = useState("");
  const [snapshot, setSnapshot] = useState("");
  const [inputPrice, setInputPrice] = useState("");
  const [outputPrice, setOutputPrice] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [retireOn, setRetireOn] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});
  const [action, setAction] = useState<ActionPhase>({ phase: "idle" });

  const actionView = actionState(action);
  const busy = action.phase === "busy";

  const submit = (): void => {
    if (busy) return;
    const checked = modelBody({
      alias: aliasName,
      providerId,
      model,
      snapshot,
      inputPrice,
      outputPrice,
      currency,
      retireOn,
    });
    if (!checked.ok) {
      setErrors({ [checked.field]: checked.message });
      return;
    }
    setErrors({});
    setAction({ phase: "busy" });
    void (async () => {
      try {
        await createModel(browserSession.api, checked.body, crypto.randomUUID());
        setAction({ phase: "done", text: label("aliasAdded") });
        props.onChanged();
      } catch (error) {
        setErrors(errorFields(error, ADD_FIELDS));
        setAction({ phase: "idle" });
      }
    })();
  };

  return (
    <>
      <Form
        label={label("addAlias")}
        submitLabel={label("addAlias")}
        fields={ADD_FIELDS}
        errors={errors}
        busy={busy}
        onSubmit={submit}
      >
        <Field
          idPrefix={idPrefix}
          name="alias"
          label={label("aliasName")}
          error={errors["alias"] ?? null}
        >
          {(control) => (
            <input
              {...control}
              className="ui-input"
              type="text"
              value={aliasName}
              onChange={(event) => setAliasName(event.target.value)}
            />
          )}
        </Field>
        <ProviderSelect
          idPrefix={idPrefix}
          value={providerId}
          providers={props.providers}
          error={errors["providerId"] ?? null}
          onChange={setProviderId}
        />
        <Field
          idPrefix={idPrefix}
          name="model"
          label={label("model")}
          error={errors["model"] ?? null}
        >
          {(control) => (
            <input
              {...control}
              className="ui-input"
              type="text"
              value={model}
              onChange={(event) => setModel(event.target.value)}
            />
          )}
        </Field>
        <Field
          idPrefix={idPrefix}
          name="snapshot"
          label={label("snapshot")}
          error={errors["snapshot"] ?? null}
        >
          {(control) => (
            <input
              {...control}
              className="ui-input"
              type="text"
              value={snapshot}
              onChange={(event) => setSnapshot(event.target.value)}
            />
          )}
        </Field>
        <Field
          idPrefix={idPrefix}
          name="inputPrice"
          label={label("inputPrice")}
          error={errors["inputPrice"] ?? null}
        >
          {(control) => (
            <input
              {...control}
              className="ui-input"
              type="text"
              value={inputPrice}
              onChange={(event) => setInputPrice(event.target.value)}
            />
          )}
        </Field>
        <Field
          idPrefix={idPrefix}
          name="outputPrice"
          label={label("outputPrice")}
          error={errors["outputPrice"] ?? null}
        >
          {(control) => (
            <input
              {...control}
              className="ui-input"
              type="text"
              value={outputPrice}
              onChange={(event) => setOutputPrice(event.target.value)}
            />
          )}
        </Field>
        <Field
          idPrefix={idPrefix}
          name="currency"
          label={label("currency")}
          error={errors["currency"] ?? null}
        >
          {(control) => (
            <input
              {...control}
              className="ui-input"
              type="text"
              value={currency}
              onChange={(event) => setCurrency(event.target.value)}
            />
          )}
        </Field>
        <Field
          idPrefix={idPrefix}
          name="retireOn"
          label={label("retireOn")}
          error={errors["retireOn"] ?? null}
        >
          {(control) => (
            <input
              {...control}
              className="ui-input"
              type="text"
              value={retireOn}
              onChange={(event) => setRetireOn(event.target.value)}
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

function AddVersionForm(props: {
  view: ModelAliasView;
  providers: readonly ProviderView[];
  onSuccess: (version: number) => void;
  onChanged: () => void;
}): ReactNode {
  const idPrefix = useId();
  const [draft] = useState(() => versionDraft(props.view));
  const [providerId, setProviderId] = useState(draft.providerId);
  const [model, setModel] = useState(draft.model);
  const [snapshot, setSnapshot] = useState(draft.snapshot);
  const [inputPrice, setInputPrice] = useState(draft.inputPrice);
  const [outputPrice, setOutputPrice] = useState(draft.outputPrice);
  const [currency, setCurrency] = useState(draft.currency);
  const [retireOn, setRetireOn] = useState(draft.retireOn);
  const [errors, setErrors] = useState<FormErrors>({});
  const [busy, setBusy] = useState(false);

  const submit = (): void => {
    if (busy) return;
    const checked = modelBody({
      alias: null,
      providerId,
      model,
      snapshot,
      inputPrice,
      outputPrice,
      currency,
      retireOn,
    });
    if (!checked.ok) {
      setErrors({ [checked.field]: checked.message });
      return;
    }
    setErrors({});
    setBusy(true);
    void (async () => {
      try {
        const version = await addModelVersion(
          browserSession.api,
          props.view.alias,
          checked.body,
          crypto.randomUUID(),
        );
        props.onSuccess(version);
        props.onChanged();
      } catch (error) {
        setErrors(errorFields(error, VERSION_FIELDS));
      } finally {
        setBusy(false);
      }
    })();
  };

  return (
    <Form
      label={label("addVersion")}
      submitLabel={label("addVersion")}
      fields={VERSION_FIELDS}
      errors={errors}
      busy={busy}
      onSubmit={submit}
    >
      <ProviderSelect
        idPrefix={idPrefix}
        value={providerId}
        providers={props.providers}
        error={errors["providerId"] ?? null}
        onChange={setProviderId}
      />
      <Field
        idPrefix={idPrefix}
        name="model"
        label={label("model")}
        error={errors["model"] ?? null}
      >
        {(control) => (
          <input
            {...control}
            className="ui-input"
            type="text"
            value={model}
            onChange={(event) => setModel(event.target.value)}
          />
        )}
      </Field>
      <Field
        idPrefix={idPrefix}
        name="snapshot"
        label={label("snapshot")}
        error={errors["snapshot"] ?? null}
      >
        {(control) => (
          <input
            {...control}
            className="ui-input"
            type="text"
            value={snapshot}
            onChange={(event) => setSnapshot(event.target.value)}
          />
        )}
      </Field>
      <Field
        idPrefix={idPrefix}
        name="inputPrice"
        label={label("inputPrice")}
        error={errors["inputPrice"] ?? null}
      >
        {(control) => (
          <input
            {...control}
            className="ui-input"
            type="text"
            value={inputPrice}
            onChange={(event) => setInputPrice(event.target.value)}
          />
        )}
      </Field>
      <Field
        idPrefix={idPrefix}
        name="outputPrice"
        label={label("outputPrice")}
        error={errors["outputPrice"] ?? null}
      >
        {(control) => (
          <input
            {...control}
            className="ui-input"
            type="text"
            value={outputPrice}
            onChange={(event) => setOutputPrice(event.target.value)}
          />
        )}
      </Field>
      <Field
        idPrefix={idPrefix}
        name="currency"
        label={label("currency")}
        error={errors["currency"] ?? null}
      >
        {(control) => (
          <input
            {...control}
            className="ui-input"
            type="text"
            value={currency}
            onChange={(event) => setCurrency(event.target.value)}
          />
        )}
      </Field>
      <Field
        idPrefix={idPrefix}
        name="retireOn"
        label={label("retireOn")}
        error={errors["retireOn"] ?? null}
      >
        {(control) => (
          <input
            {...control}
            className="ui-input"
            type="text"
            value={retireOn}
            onChange={(event) => setRetireOn(event.target.value)}
          />
        )}
      </Field>
    </Form>
  );
}

function MoveAliasForm(props: {
  view: ModelAliasView;
  onMoved: (text: string, lines: string[]) => void;
  onChanged: () => void;
}): ReactNode {
  const idPrefix = useId();
  const [version, setVersion] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});
  const [busy, setBusy] = useState(false);

  const submit = (): void => {
    if (busy) return;
    const checked = moveBody(Number(version));
    if (!checked.ok) {
      setErrors({ version: checked.message });
      return;
    }
    setErrors({});
    setBusy(true);
    void (async () => {
      try {
        const result = await moveModel(
          browserSession.api,
          props.view.alias,
          checked.body,
          crypto.randomUUID(),
        );
        props.onMoved(moveText(result), moveLines(result));
        props.onChanged();
      } catch (error) {
        setErrors(errorFields(error, ["version"]));
      } finally {
        setBusy(false);
      }
    })();
  };

  return (
    <Form
      label={label("moveForm")}
      submitLabel={label("moveSubmit")}
      fields={["version"]}
      errors={errors}
      busy={busy}
      onSubmit={submit}
    >
      <Field
        idPrefix={idPrefix}
        name="version"
        label={label("moveTo")}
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

function AliasPanel(props: {
  view: ModelAliasView;
  providers: readonly ProviderView[];
  canEdit: boolean;
  onChanged: () => void;
}): ReactNode {
  const [action, setAction] = useState<ActionPhase>({ phase: "idle" });
  const [lines, setLines] = useState<readonly string[]>([]);

  const actionView = actionState(action);
  const title = (LLM_NAMES["aliasPanel"] ?? "Model alias {alias}").replace(
    "{alias}",
    props.view.alias,
  );

  const added = (version: number): void => {
    setLines([]);
    setAction({
      phase: "done",
      text: (LLM_NAMES["versionAdded"] ?? "Version {n} added.").replace("{n}", String(version)),
    });
  };

  const moved = (text: string, nextLines: string[]): void => {
    setLines(nextLines);
    setAction({ phase: "done", text });
  };

  return (
    <Section title={title} headingLevel={3}>
      {props.canEdit ? (
        <AddVersionForm
          view={props.view}
          providers={props.providers}
          onSuccess={added}
          onChanged={props.onChanged}
        />
      ) : null}
      {props.canEdit ? (
        <MoveAliasForm view={props.view} onMoved={moved} onChanged={props.onChanged} />
      ) : null}
      {actionView.status === null ? null : (
        <p role={actionView.status.role}>{actionView.status.text}</p>
      )}
      {lines.length === 0 ? null : (
        <ul aria-label={label("affected")}>
          {lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
    </Section>
  );
}

export function AliasesSection(props: {
  providers: readonly ProviderView[];
  reloadKey: number;
  selectedAlias: string | null;
  canEdit: boolean;
  onChanged: () => void;
}): ReactNode {
  const [models, setModels] = useState<readonly ModelAliasView[]>([]);
  const [listError, setListError] = useState<unknown>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setListError(null);
    void loadModels(browserSession.api, controller.signal).then(
      (list) => {
        if (controller.signal.aborted) return;
        setModels(list);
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
  }, [props.reloadKey]);

  const rows = useMemo(() => aliasRows(models), [models]);
  const list = useMemo(() => loadedList(rows), [rows]);

  const columns = TABLE.columns.map((column) => ({
    ...column,
    cell: (row: AliasRow): ReactNode => {
      switch (column.key) {
        case "alias":
          return <Link to={`?alias=${row.alias}`}>{row.alias}</Link>;
        case "head":
          return row.head;
        case "provider":
          return row.provider;
        case "region":
          return row.region;
        case "model":
          return row.model;
        case "snapshot":
          return row.snapshot;
        case "price":
          return row.price;
        case "retires":
          return row.retires;
        default:
          return null;
      }
    },
  }));

  const selected =
    props.selectedAlias === null
      ? null
      : (models.find((item) => item.alias === props.selectedAlias) ?? null);
  const missing =
    loaded &&
    listError === null &&
    props.selectedAlias !== null &&
    selected === null;

  return (
    <Section title={label("aliasesHeading")}>
      {listError === null ? (
        <DataTable
          caption={TABLE.caption}
          captionDisplay="hidden"
          columns={columns}
          list={list}
          rowKey={(row) => row.alias}
          {...(TABLE.emptyTitle === undefined ? {} : { emptyTitle: TABLE.emptyTitle })}
          {...(TABLE.emptyDescription === undefined
            ? {}
            : { emptyDescription: TABLE.emptyDescription })}
        />
      ) : (
        <ErrorPanel error={listError} />
      )}
      {props.canEdit ? <AddAliasForm providers={props.providers} onChanged={props.onChanged} /> : null}
      {selected === null ? null : (
        <AliasPanel
          view={selected}
          providers={props.providers}
          canEdit={props.canEdit}
          onChanged={props.onChanged}
        />
      )}
      {missing ? <p>{label("aliasMissing")}</p> : null}
    </Section>
  );
}
