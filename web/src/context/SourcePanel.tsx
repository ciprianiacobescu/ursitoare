import { useEffect, useId, useMemo, useState } from "react";
import type { ReactNode } from "react";

import { ApiRequestError } from "../api/client.ts";
import { browserSession } from "../auth/browser-session.ts";
import { ConfirmDialog } from "../kit/ConfirmDialog.tsx";
import { ErrorPanel } from "../kit/ErrorPanel.tsx";
import { LoadingState } from "../kit/LoadingState.tsx";
import { DataTable } from "../kit/data/DataTable.tsx";
import { Field } from "../kit/data/Field.tsx";
import { Form } from "../kit/data/Form.tsx";
import { FORM_ERROR_KEY } from "../kit/data/form-errors.ts";
import type { FormErrors } from "../kit/data/form-errors.ts";
import type { CursorList, CursorListState } from "../kit/data/cursor-list.ts";
import { Section } from "../kit/layout/Section.tsx";
import { CONTEXT_NAMES, contextErrorMessage } from "./messages.ts";
import { CONTEXT_TABLES } from "./pages.ts";
import {
  addContextVersion,
  checkVersionText,
  currentText,
  loadContextDetail,
  panelHeading,
  retireContextSource,
  retireDialogText,
  sourceFacts,
  versionRows,
} from "./sources.ts";
import type { ContextDetailRow, VersionTableRow } from "./sources.ts";

const VERSION_FIELDS = ["text"] as const;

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

function isMissing(error: unknown): boolean {
  return (
    error instanceof ApiRequestError &&
    (error.status === 404 || error.code === "NOT_FOUND")
  );
}

export function SourcePanel(props: {
  id: string;
  reloadKey: number;
  onChanged: () => void;
}): ReactNode {
  const idPrefix = useId();
  const [detail, setDetail] = useState<ContextDetailRow | null>(null);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [panelMessage, setPanelMessage] = useState<{
    role: "status" | "alert";
    text: string;
  } | null>(null);
  const [versionText, setVersionText] = useState("");
  const [versionErrors, setVersionErrors] = useState<FormErrors>({});
  const [versionBusy, setVersionBusy] = useState(false);
  const [retireOpen, setRetireOpen] = useState(false);
  const [retireBusy, setRetireBusy] = useState(false);

  useEffect(() => {
    let active = true;
    setLoadError(null);
    void loadContextDetail(browserSession.api, props.id).then(
      (next) => {
        if (!active) return;
        setDetail(next);
        setVersionText(currentText(next));
      },
      (error: unknown) => {
        if (!active) return;
        setLoadError(error);
      },
    );
    return () => {
      active = false;
    };
  }, [props.id, props.reloadKey]);

  const rows = useMemo(() => (detail === null ? [] : versionRows(detail)), [detail]);
  const versionList = useMemo(() => loadedList(rows), [rows]);

  const columns = CONTEXT_TABLES.versions.columns.map((column) => ({
    ...column,
    cell: (row: VersionTableRow): ReactNode => {
      switch (column.key) {
        case "version":
          return row.version;
        case "saved":
          return row.saved;
        case "savedBy":
          return row.savedBy;
        case "tokens":
          return row.tokens;
        case "state":
          return row.state;
        default:
          return null;
      }
    },
  }));

  const submitVersion = (): void => {
    if (versionBusy) return;
    setVersionErrors({});
    setPanelMessage(null);
    const current = detail === null ? "" : currentText(detail);
    const checked = checkVersionText(versionText, current);
    if (!checked.ok) {
      setVersionErrors({ text: checked.message });
      return;
    }
    setVersionBusy(true);
    void (async () => {
      try {
        const answer = await addContextVersion(
          browserSession.api,
          props.id,
          versionText,
          crypto.randomUUID(),
        );
        setDetail(answer);
        setVersionText(currentText(answer));
        setPanelMessage({
          role: "status",
          text: label("versionAdded").replace("{n}", String(answer.currentVersion)),
        });
        props.onChanged();
      } catch (error) {
        setVersionErrors({ [FORM_ERROR_KEY]: contextErrorMessage(error) });
      } finally {
        setVersionBusy(false);
      }
    })();
  };

  const confirmRetire = (): void => {
    setRetireOpen(false);
    if (retireBusy) return;
    setRetireBusy(true);
    setVersionErrors({});
    setPanelMessage(null);
    void (async () => {
      try {
        const answer = await retireContextSource(
          browserSession.api,
          props.id,
          crypto.randomUUID(),
        );
        setDetail(answer);
        setVersionText(currentText(answer));
        setPanelMessage({ role: "status", text: label("retiredDone") });
        props.onChanged();
      } catch (error) {
        setPanelMessage({ role: "alert", text: contextErrorMessage(error) });
      } finally {
        setRetireBusy(false);
      }
    })();
  };

  if (loadError !== null) {
    if (isMissing(loadError)) return <p>{label("sourceMissing")}</p>;
    return <ErrorPanel error={loadError} />;
  }
  if (detail === null) {
    return <LoadingState label="Loading source" />;
  }

  const dialog = retireDialogText(detail.uri);
  const active = detail.state === "active";

  return (
    <Section title={panelHeading(detail.uri)} headingLevel={2} className="break-words">
      <dl className="runs-details">
        {sourceFacts(detail).map((fact) => (
          <div key={fact.term} className="runs-detail-row">
            <dt>{fact.term}</dt>
            <dd>{fact.value}</dd>
          </div>
        ))}
      </dl>
      {active ? null : <p>{label("retiredNote")}</p>}
      <Section title={label("currentText")} headingLevel={3}>
        <pre className="runs-payload">{currentText(detail)}</pre>
      </Section>
      <DataTable
        caption={CONTEXT_TABLES.versions.caption}
        captionDisplay="hidden"
        columns={columns}
        list={versionList}
        rowKey={(row) => row.version}
        {...(CONTEXT_TABLES.versions.emptyTitle === undefined
          ? {}
          : { emptyTitle: CONTEXT_TABLES.versions.emptyTitle })}
      />
      {panelMessage === null ? null : (
        <p className="tools-feedback" role={panelMessage.role}>
          {panelMessage.text}
        </p>
      )}
      {active ? (
        <>
          <Form
            label={label("versionForm")}
            submitLabel={label("versionSubmit")}
            fields={VERSION_FIELDS}
            errors={versionErrors}
            busy={versionBusy}
            onSubmit={submitVersion}
          >
            <Field
              idPrefix={idPrefix}
              name="text"
              label={label("text")}
              error={versionErrors["text"] ?? null}
            >
              {(control) => (
                <textarea
                  {...control}
                  className="ui-input"
                  value={versionText}
                  onChange={(event) => setVersionText(event.target.value)}
                />
              )}
            </Field>
          </Form>
          <div>
            <button
              type="button"
              className="ui-button"
              aria-disabled={retireBusy ? true : undefined}
              onClick={() => {
                if (!retireBusy) setRetireOpen(true);
              }}
            >
              {label("retire")}
            </button>
          </div>
          <ConfirmDialog
            open={retireOpen}
            title={dialog.title}
            description={dialog.description}
            action={dialog.action}
            destructive
            onConfirm={confirmRetire}
            onCancel={() => setRetireOpen(false)}
          />
        </>
      ) : null}
    </Section>
  );
}
