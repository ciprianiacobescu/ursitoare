import { useEffect, useId, useMemo, useState } from "react";
import type { ReactNode } from "react";

import { ApiRequestError } from "../api/client.ts";
import { browserSession } from "../auth/browser-session.ts";
import { ConfirmDialog } from "../kit/ConfirmDialog.tsx";
import { ErrorPanel } from "../kit/ErrorPanel.tsx";
import { DataTable } from "../kit/data/DataTable.tsx";
import type { CursorList, CursorListState } from "../kit/data/cursor-list.ts";
import type { DataTableSpec } from "../kit/data/data-table.ts";
import { Field } from "../kit/data/Field.tsx";
import { Section } from "../kit/layout/Section.tsx";
import { actionState } from "../tools/pages.ts";
import type { ActionPhase } from "../tools/pages.ts";
import { isRecord } from "./common.ts";
import {
  confirmChange,
  confirmDialogText,
  confirmRows,
  loadConfirmations,
  loadFlowIds,
} from "./confirmations.ts";
import type { ConfirmationView } from "./confirmations.ts";
import { LLM_NAMES, llmErrorMessage } from "./messages.ts";
import { LLM_TABLES } from "./pages.ts";

const TABLE: DataTableSpec = LLM_TABLES["confirmations"] ?? {
  caption: "Waiting for owner confirmation",
  columns: [{ key: "change", header: "Change", rowHeader: true }],
  emptyTitle: "Nothing waits for this flow",
};

const CONFIRM_FOR = LLM_NAMES["confirmFor"] ?? "Confirm for {flow}";

type ConfirmRow = ReturnType<typeof confirmRows>[number];

interface DialogTarget {
  view: ConfirmationView;
  flowId: string;
  title: string;
  description: string;
  action: string;
}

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

function readsAgain(error: unknown): boolean {
  if (!(error instanceof ApiRequestError)) return false;
  const details = error.details;
  if (!isRecord(details)) return false;
  if (error.status === 409 && error.code === "IN_USE") {
    return details["reason"] === "head_moved";
  }
  if (error.status === 422 && error.code === "OPERATION_REFUSED") {
    return details["reason"] === "nothing_pending";
  }
  return false;
}

export function PendingSection(props: {
  initialFlow: string | null;
  canConfirm: boolean;
}): ReactNode {
  const idPrefix = useId();
  const [flows, setFlows] = useState<readonly string[]>([]);
  const [flow, setFlow] = useState<string | null>(props.initialFlow);
  const [items, setItems] = useState<readonly ConfirmationView[]>([]);
  const [listError, setListError] = useState<unknown>(null);
  const [listKey, setListKey] = useState(0);
  const [action, setAction] = useState<ActionPhase>({ phase: "idle" });
  const [dialog, setDialog] = useState<DialogTarget | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void loadFlowIds(browserSession.api, controller.signal).then(
      (list) => {
        if (controller.signal.aborted) return;
        setFlows(list);
      },
      () => undefined,
    );
    return () => {
      controller.abort();
    };
  }, []);

  useEffect(() => {
    if (props.initialFlow !== null) setFlow(props.initialFlow);
  }, [props.initialFlow]);

  useEffect(() => {
    if (flow === null) {
      setItems([]);
      setListError(null);
      return undefined;
    }
    const controller = new AbortController();
    void loadConfirmations(browserSession.api, flow, controller.signal).then(
      (list) => {
        if (controller.signal.aborted) return;
        setItems(list);
        setListError(null);
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        setListError(error);
      },
    );
    return () => {
      controller.abort();
    };
  }, [flow, listKey]);

  const rows = useMemo(() => confirmRows(items), [items]);
  const list = useMemo(() => loadedList(rows), [rows]);
  const actionView = actionState(action);
  const descriptionId = (change: string): string =>
    `${idPrefix}-${change.replace(/[^A-Za-z0-9_-]/g, "-")}`;

  const columns = TABLE.columns.map((column) => ({
    ...column,
    cell: (row: ConfirmRow): ReactNode => {
      switch (column.key) {
        case "change":
          return <span id={descriptionId(row.change)}>{row.change}</span>;
        case "held":
          return row.held;
        case "now":
          return row.now;
        case "flags":
          return row.flags;
        case "heldBy":
          return row.heldBy;
        case "confirm": {
          if (!props.canConfirm || flow === null) return null;
          const view = items.find((item) => `Model alias ${item.ref}` === row.change || `Profile ${item.ref}` === row.change);
          if (view === undefined) return null;
          return (
            <button
              type="button"
              className="ui-button"
              aria-describedby={descriptionId(row.change)}
              onClick={() => {
                const text = confirmDialogText(flow, view);
                setDialog({ view, flowId: flow, ...text });
              }}
            >
              {CONFIRM_FOR.replace("{flow}", flow)}
            </button>
          );
        }
        default:
          return null;
      }
    },
  }));

  const apply = (target: DialogTarget): void => {
    setDialog(null);
    void (async () => {
      try {
        const result = await confirmChange(
          browserSession.api,
          target.flowId,
          target.view,
          crypto.randomUUID(),
        );
        setAction({
          phase: "done",
          text: label("confirmedText")
            .replace("{ref}", result.ref)
            .replace("{flow}", target.flowId)
            .replace("{n}", String(result.to)),
        });
        setListKey((current) => current + 1);
      } catch (error) {
        setAction({ phase: "failed", text: llmErrorMessage(error) });
        if (readsAgain(error)) setListKey((current) => current + 1);
      }
    })();
  };

  return (
    <Section title={label("pendingHeading")}>
      <Field
        idPrefix={idPrefix}
        name="flow"
        label={label("flowField")}
      >
        {(control) => (
          <select
            {...control}
            className="ui-input"
            value={flow ?? ""}
            onChange={(event) => setFlow(event.target.value === "" ? null : event.target.value)}
          >
            <option value="">{label("chooseFlow")}</option>
            {flows.map((id) => (
              <option key={id} value={id}>
                {id}
              </option>
            ))}
          </select>
        )}
      </Field>
      {listError === null ? (
        <DataTable
          caption={TABLE.caption}
          captionDisplay="hidden"
          columns={columns}
          list={list}
          rowKey={(row) => row.change}
          {...(TABLE.emptyTitle === undefined ? {} : { emptyTitle: TABLE.emptyTitle })}
          {...(TABLE.emptyDescription === undefined
            ? {}
            : { emptyDescription: TABLE.emptyDescription })}
        />
      ) : (
        <ErrorPanel error={listError} />
      )}
      {actionView.status === null ? null : (
        <p role={actionView.status.role}>{actionView.status.text}</p>
      )}
      {dialog === null ? null : (
        <ConfirmDialog
          open
          title={dialog.title}
          description={dialog.description}
          action={dialog.action}
          onConfirm={() => apply(dialog)}
          onCancel={() => setDialog(null)}
        />
      )}
    </Section>
  );
}
