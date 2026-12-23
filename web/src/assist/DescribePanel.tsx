import { useEffect, useId, useRef, useState } from "react";
import type { ReactNode } from "react";

import { browserSession } from "../auth/browser-session.ts";
import type { EditorPanelContext } from "../flows/editor-panels.ts";
import { loadVersion } from "../flows/versions.ts";
import { Field } from "../kit/data/Field.tsx";
import { Form } from "../kit/data/Form.tsx";
import { Button } from "../ui/button.tsx";
import { assistErrorMessage } from "./messages.ts";
import {
  checkDescription,
  draftPlacement,
  endText,
  finalRound,
  heldText,
  roundLines,
  runRounds,
  unreadText,
} from "./rounds.ts";
import type { AuthorRoundRow, RoundsControl } from "./rounds.ts";

export function DescribePanel({ context }: { context: EditorPanelContext }): ReactNode {
  const idPrefix = useId();
  const [description, setDescription] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [alert, setAlert] = useState<string | null>(null);
  const [rounds, setRounds] = useState<AuthorRoundRow[]>([]);
  const [started, setStarted] = useState(false);
  const [closing, setClosing] = useState<string | null>(null);
  const [held, setHeld] = useState<AuthorRoundRow | null>(null);
  const [heldUnread, setHeldUnread] = useState(false);
  const [busy, setBusy] = useState(false);
  const [looping, setLooping] = useState(false);
  const busyRef = useRef(false);
  const stoppedRef = useRef(false);
  const mountedRef = useRef(true);
  const dirtyRef = useRef(context.dirty ?? false);
  dirtyRef.current = context.dirty ?? false;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      stoppedRef.current = true;
    };
  }, []);

  const placeDraft = async (row: AuthorRoundRow, explicit = false): Promise<boolean> => {
    if (row.draft === null) return false;
    try {
      const detail = await loadVersion(browserSession.api, context.flowId, row.draft.hash);
      if (!mountedRef.current) return false;
      if (!explicit && (dirtyRef.current ?? false)) {
        setHeldUnread(false);
        setHeld(row);
        return false;
      }
      context.setText?.(detail.text, detail);
      return true;
    } catch (error) {
      if (mountedRef.current) {
        setAlert(assistErrorMessage(error));
        setHeldUnread(true);
        setHeld(row);
      }
      return false;
    }
  };

  const finish = async (result: { rounds: AuthorRoundRow[]; error: unknown }): Promise<void> => {
    if (!mountedRef.current) return;
    context.refreshVersions?.();
    const last = result.rounds.at(-1) ?? null;
    const withDraft = finalRound(result.rounds);
    if (result.error !== null) {
      setAlert(assistErrorMessage(result.error));
    }
    if (withDraft === null || withDraft.draft === null) {
      if (result.error === null && last !== null) {
        setClosing(endText(withDraft ?? last, stoppedRef.current));
      }
      return;
    }
    const placement = draftPlacement(withDraft, dirtyRef.current ?? false);
    if (placement === "load") {
      if (await placeDraft(withDraft)) {
        if (result.error === null && mountedRef.current) {
          setClosing(endText(withDraft, stoppedRef.current));
        }
      }
    } else if (placement === "hold") {
      setHeldUnread(false);
      setHeld(withDraft);
    }
  };

  const submit = (): void => {
    if (busyRef.current) return;
    const check = checkDescription(description);
    if (!check.ok) {
      setFieldError(check.message);
      return;
    }
    setFieldError(null);
    setAlert(null);
    setClosing(null);
    setHeld(null);
    setHeldUnread(false);
    setRounds([]);
    setStarted(true);
    stoppedRef.current = false;
    busyRef.current = true;
    setBusy(true);
    setLooping(true);
    const control: RoundsControl = {
      stopped: () => stoppedRef.current,
      onRound: (row) => {
        if (!mountedRef.current) return;
        setRounds((previous) => [...previous, row]);
      },
      newKey: () => crypto.randomUUID(),
    };
    void (async () => {
      try {
        const result = await runRounds(
          browserSession.api,
          { flowId: context.flowId, description },
          control,
        );
        await finish(result);
      } finally {
        busyRef.current = false;
        if (mountedRef.current) {
          setBusy(false);
          setLooping(false);
        }
      }
    })();
  };

  const loadHeld = async (): Promise<void> => {
    if (held === null || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setAlert(null);
    try {
      if (await placeDraft(held, true)) {
        if (!mountedRef.current) return;
        setClosing(endText(held, stoppedRef.current));
        setHeldUnread(false);
        setHeld(null);
      }
    } finally {
      busyRef.current = false;
      if (mountedRef.current) setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="[&>form]:flex [&>form]:flex-col [&>form]:items-stretch [&>form]:gap-2 sm:[&>form]:flex-row sm:[&>form]:items-end [&_.ui-field]:flex-1 [&_.ui-field]:min-w-0">
        <Form
          label="Flow description"
          submitLabel="Draft the flow"
          fields={["description"]}
          errors={fieldError === null ? {} : { description: fieldError }}
          busy={busy}
          onSubmit={submit}
        >
          <Field idPrefix={idPrefix} name="description" label="Describe the flow" error={fieldError}>
            {(control) => (
              <textarea
                {...control}
                className="ui-input field-sizing-content max-h-60 overflow-y-auto"
                value={description}
                onChange={(event) => {
                  setDescription(event.target.value);
                  setFieldError(null);
                }}
              />
            )}
          </Field>
        </Form>
      </div>
      {looping ? (
        <Button
          onClick={() => {
            stoppedRef.current = true;
          }}
        >
          Stop
        </Button>
      ) : null}
      {alert === null ? null : <p role="alert">{alert}</p>}
      {closing === null && held === null ? null : (
        <p role="status">
          {held === null ? closing : heldUnread ? unreadText(held) : heldText(held)}
        </p>
      )}
      {held === null ? null : (
        <Button onClick={() => { void loadHeld(); }}>Load the draft</Button>
      )}
      {started ? (
        <ul aria-label="Rounds" className="flow-issues">
          {rounds.map((row, index) => (
            <li key={`${row.requestId}-${row.round}-${index}`}>
              {roundLines(row).map((line, lineIndex) => (
                <p key={lineIndex} className="flow-hint">
                  {line}
                </p>
              ))}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
