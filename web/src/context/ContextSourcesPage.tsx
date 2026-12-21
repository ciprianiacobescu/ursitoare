import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { useLocation } from "react-router";

import { PageHeader } from "../kit/layout/PageHeader.tsx";
import { PAGE_WIDTHS } from "../kit/layout/layout.ts";
import { cn } from "../ui/cn.ts";
import { CONTEXT_NAMES } from "./messages.ts";
import { CONTEXT_TITLES, sourceIdFromSearch } from "./pages.ts";
import { SourcePanel } from "./SourcePanel.tsx";
import { SourcesSection } from "./SourcesSection.tsx";

export function ContextSourcesPage(): ReactNode {
  const location = useLocation();
  const selectedId = sourceIdFromSearch(location.search);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const previous = document.title;
    document.title = CONTEXT_TITLES.page;
    return () => {
      document.title = previous;
    };
  }, []);

  const onChanged = (): void => {
    setReloadKey((current) => current + 1);
  };

  return (
    <div className={cn("tools-page", PAGE_WIDTHS.list)}>
      <PageHeader title={CONTEXT_NAMES["heading"] ?? "Context sources"} />
      <SourcesSection reloadKey={reloadKey} onChanged={onChanged} />
      {selectedId === null ? null : (
        <SourcePanel id={selectedId} reloadKey={reloadKey} onChanged={onChanged} />
      )}
    </div>
  );
}
