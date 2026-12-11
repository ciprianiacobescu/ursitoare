import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { Link, useLocation } from "react-router";

import { browserSession } from "../auth/browser-session.ts";
import { useSession } from "../auth/use-session.ts";
import { PageHeader } from "../kit/layout/PageHeader.tsx";
import { PAGE_WIDTHS } from "../kit/layout/layout.ts";
import { cn } from "../ui/cn.ts";
import { AliasesSection } from "./AliasesSection.tsx";
import { GrantsSection } from "./GrantsSection.tsx";
import { LLM_NAMES } from "./messages.ts";
import { LLM_TITLES, aliasFromSearch, modelsAccess, providerIdFromSearch } from "./pages.ts";
import { ProviderPanel } from "./ProviderPanel.tsx";
import { ProvidersSection } from "./ProvidersSection.tsx";
import { loadProviders } from "./providers.ts";
import type { ProviderView } from "./providers.ts";

export function ModelsPage(): ReactNode {
  const location = useLocation();
  const session = useSession();
  const selectedId = providerIdFromSearch(location.search);
  const selectedAlias = aliasFromSearch(location.search);

  const [providers, setProviders] = useState<readonly ProviderView[]>([]);
  const [listError, setListError] = useState<unknown>(null);
  const [loaded, setLoaded] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const previous = document.title;
    document.title = LLM_TITLES.models;
    return () => {
      document.title = previous;
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setListError(null);
    void loadProviders(browserSession.api, controller.signal).then(
      (list) => {
        if (controller.signal.aborted) return;
        setProviders(list);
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
      ? modelsAccess(session.me.capabilities)
      : null;
  const canManage = access?.manageProviders ?? false;
  const canEdit = access?.editModels ?? false;
  const provider =
    selectedId === null
      ? null
      : (providers.find((item) => item.id === selectedId) ?? null);
  const missing = loaded && listError === null && selectedId !== null && provider === null;
  const onChanged = (): void => {
    setReloadKey((current) => current + 1);
  };

  return (
    <div className={cn("tools-page", PAGE_WIDTHS.list)}>
      <PageHeader title={LLM_NAMES["heading"] ?? "Models"} />
      <ProvidersSection
        providers={providers}
        error={listError}
        canManage={canManage}
        onChanged={onChanged}
      />
      {provider === null ? null : (
        <ProviderPanel provider={provider} canManage={canManage} onChanged={onChanged} />
      )}
      {missing ? <p>{LLM_NAMES["providerMissing"]}</p> : null}
      <AliasesSection
        providers={providers}
        reloadKey={reloadKey}
        selectedAlias={selectedAlias}
        canEdit={canEdit}
        onChanged={onChanged}
      />
      <GrantsSection />
      <p>
        <Link to="/admin/models/profiles">{LLM_NAMES["openProfiles"]}</Link>
      </p>
    </div>
  );
}
