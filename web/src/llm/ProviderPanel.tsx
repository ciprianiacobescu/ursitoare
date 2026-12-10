import { useId, useRef, useState } from "react";
import type { ReactNode } from "react";

import { browserSession } from "../auth/browser-session.ts";
import { ConfirmDialog } from "../kit/ConfirmDialog.tsx";
import { Field } from "../kit/data/Field.tsx";
import { Form } from "../kit/data/Form.tsx";
import { FORM_ERROR_KEY } from "../kit/data/form-errors.ts";
import type { FormErrors } from "../kit/data/form-errors.ts";
import { Section } from "../kit/layout/Section.tsx";
import { actionState } from "../tools/pages.ts";
import type { ActionPhase } from "../tools/pages.ts";
import { LLM_NAMES, llmErrorMessage } from "./messages.ts";
import {
  changeProviderRegion,
  keyAction,
  keyBody,
  keyDetail,
  keyText,
  regionBody,
  regionResultText,
  rotateBody,
  rotateProviderKey,
  storeProviderKey,
} from "./providers.ts";
import type { ProviderView } from "./providers.ts";

function label(key: string): string {
  return LLM_NAMES[key] ?? key;
}

export function ProviderPanel(props: {
  provider: ProviderView;
  canManage: boolean;
  onChanged: () => void;
}): ReactNode {
  const { provider, canManage, onChanged } = props;
  const idPrefix = useId();
  const secret = useRef<HTMLInputElement | null>(null);
  const [headerName, setHeaderName] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});
  const [action, setAction] = useState<ActionPhase>({ phase: "idle" });
  const [newRegion, setNewRegion] = useState("");
  const [regionErrors, setRegionErrors] = useState<FormErrors>({});
  const [regionOpen, setRegionOpen] = useState(false);
  const [regionLines, setRegionLines] = useState<readonly string[]>([]);

  const current = keyAction(provider);
  const actionView = actionState(action);
  const busy = action.phase === "busy";
  const detail = keyDetail(provider);
  const title = (LLM_NAMES["providerPanel"] ?? "Provider {id}").replace("{id}", provider.id);
  const submitLabel = current === "rotate" ? label("rotateKey") : label("storeKey");

  const clearSecret = (): string => {
    const value = secret.current?.value ?? "";
    if (secret.current !== null) secret.current.value = "";
    return value;
  };

  const fail = (error: unknown): void => {
    setErrors({ [FORM_ERROR_KEY]: llmErrorMessage(error) });
    setAction({ phase: "idle" });
  };

  const askRegion = (): void => {
    if (busy) return;
    const checked = regionBody(newRegion);
    if (!checked.ok) {
      setRegionErrors({ newRegion: checked.message });
      return;
    }
    setRegionErrors({});
    setRegionOpen(true);
  };

  const changeRegion = (): void => {
    setRegionOpen(false);
    if (busy) return;
    const checked = regionBody(newRegion);
    if (!checked.ok) {
      setRegionErrors({ newRegion: checked.message });
      return;
    }
    setRegionErrors({});
    setAction({ phase: "busy" });
    void (async () => {
      try {
        const result = await changeProviderRegion(
          browserSession.api,
          provider.id,
          checked.body,
          crypto.randomUUID(),
        );
        const text = regionResultText(result);
        setRegionLines(text.lines);
        setAction({ phase: "done", text: text.summary });
        onChanged();
      } catch (error) {
        setRegionErrors({ [FORM_ERROR_KEY]: llmErrorMessage(error) });
        setAction({ phase: "idle" });
      }
    })();
  };

  const submit = (): void => {
    if (busy || current === "none") return;
    const value = clearSecret();
    const draft = { value, headerName };
    if (current === "store") {
      const checked = keyBody(provider.kind, draft);
      if (!checked.ok) {
        setErrors({ [checked.field]: checked.message });
        return;
      }
      setErrors({});
      setAction({ phase: "busy" });
      void (async () => {
        try {
          await storeProviderKey(
            browserSession.api,
            provider.id,
            checked.body,
            crypto.randomUUID(),
          );
          setRegionLines([]);
          setAction({ phase: "done", text: label("keyDone") });
          onChanged();
        } catch (error) {
          fail(error);
        }
      })();
      return;
    }
    const rotated = rotateBody(draft);
    if (!rotated.ok) {
      setErrors({ [rotated.field]: rotated.message });
      return;
    }
    setErrors({});
    setAction({ phase: "busy" });
    void (async () => {
      try {
        await rotateProviderKey(
          browserSession.api,
          provider.id,
          rotated.body,
          crypto.randomUUID(),
        );
        setRegionLines([]);
        setAction({ phase: "done", text: label("keyRotated") });
        onChanged();
      } catch (error) {
        fail(error);
      }
    })();
  };

  return (
    <Section title={title}>
      <p>{keyText(provider)}</p>
      {detail === null ? null : <p>{detail}</p>}
      <p>Region: {provider.region}</p>
      <p>
        Origin: {provider.origin}
        {provider.basePath === null ? "" : provider.basePath}
      </p>
      {canManage && current !== "none" ? (
        <Form
          label={label("keyForm")}
          submitLabel={submitLabel}
          fields={["headerName", "value"]}
          errors={errors}
          busy={busy}
          onSubmit={submit}
        >
          <Field
            idPrefix={idPrefix}
            name="value"
            label={label("apiKey")}
            error={errors["value"] ?? null}
          >
            {(control) => (
              <input
                {...control}
                ref={secret}
                className="ui-input"
                type="password"
                autoComplete="off"
              />
            )}
          </Field>
          <Field
            idPrefix={idPrefix}
            name="headerName"
            label={label("headerName")}
            hint={label("headerNameHint")}
            error={errors["headerName"] ?? null}
          >
            {(control) => (
              <input
                {...control}
                className="ui-input"
                type="text"
                value={headerName}
                onChange={(event) => setHeaderName(event.target.value)}
              />
            )}
          </Field>
        </Form>
      ) : null}
      {canManage ? (
        <Form
          label={label("regionForm")}
          submitLabel={label("changeRegion")}
          fields={["newRegion"]}
          errors={regionErrors}
          busy={busy}
          onSubmit={askRegion}
        >
          <Field
            idPrefix={idPrefix}
            name="newRegion"
            label={label("newRegion")}
            error={regionErrors["newRegion"] ?? null}
          >
            {(control) => (
              <input
                {...control}
                className="ui-input"
                type="text"
                value={newRegion}
                onChange={(event) => setNewRegion(event.target.value)}
              />
            )}
          </Field>
        </Form>
      ) : null}
      {actionView.status === null ? null : (
        <p role={actionView.status.role}>{actionView.status.text}</p>
      )}
      {regionLines.length === 0 ? null : (
        <ul aria-label={label("affected")}>
          {regionLines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
      {canManage ? (
        <ConfirmDialog
          open={regionOpen}
          title={`${label("changeRegion")} of ${provider.id}`}
          description={label("regionNote")}
          action={LLM_NAMES["regionApply"] ?? "Apply region change"}
          onConfirm={changeRegion}
          onCancel={() => setRegionOpen(false)}
        />
      ) : null}
    </Section>
  );
}
