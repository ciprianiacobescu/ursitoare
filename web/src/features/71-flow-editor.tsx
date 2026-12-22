import type { FeatureSpec } from "../app/features.ts";
import { DescribePanel } from "../assist/DescribePanel.tsx";
import { DESCRIBE_PANEL } from "../assist/pages.ts";
import { registerEditorPanel } from "../flows/editor-panels.ts";
import type { EditorPanelContext } from "../flows/editor-panels.ts";
import { FlowEditorPage } from "../flows/FlowEditorPage.tsx";

registerEditorPanel({
  id: DESCRIBE_PANEL.id,
  title: DESCRIBE_PANEL.title,
  capability: DESCRIBE_PANEL.capability,
  placement: "side",
  render: (context: EditorPanelContext) => <DescribePanel context={context} />,
});

export const feature: FeatureSpec = {
  id: "flow-editor",
  path: "/flows/:flowId",
  element: <FlowEditorPage />,
};
