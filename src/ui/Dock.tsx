import { DockArea } from "nsh/base";
import type { DockPanel, DockTab } from "nsh/base";
import { split, Text, token, View } from "nsh";
import { classes } from "./Style";
import type { JSX, Signal } from "nsh";
import type { DockAreaLayout } from "nsh/base";

export interface DockPanelSpec {
  key: string;
  title: string;
  content: string;
}

export interface DockWorkspaceProps {
  panels: DockPanelSpec[];
  layout: Signal<DockAreaLayout>;
  class?: string;
}

const DOCK_OWN = ["panels", "layout"] as const;

export function DockWorkspace(props: DockWorkspaceProps): JSX.Element {
  const [own, rest] = split(props, DOCK_OWN);
  const titleOf = (key: string) => own.panels.find((panel) => panel.key === key)?.title ?? key;
  const contentOf = (key: string) => own.panels.find((panel) => panel.key === key)?.content ?? "";
  return (
    <DockArea
      {...rest}
      layout={own.layout()}
      onLayoutChange={(e) => own.layout.set(e.layout)}
      class={classes("size-full", rest.class)}
      tabBarClass="flex-row items-center gap-1 border-b border-border bg-muted px-2 h-9"
      tabClass="h-full flex-row items-center justify-center rounded-t-md px-3 text-xs text-muted-foreground hover:text-foreground selected:bg-card selected:font-medium selected:text-foreground"
      handleClass="w-1 bg-border group-hover:bg-ring group-active:bg-ring"
      handleThumbClass="h-8 w-1 rounded-full bg-muted-foreground opacity-0 transition-opacity group-hover:opacity-60"
      renderTab={(tab: DockTab) => (
        <View
          class="h-full flex-row items-center justify-center rounded-t-(--radius) px-3"
          style={{ backgroundColor: tab.active ? token("card") : "transparent" }}
        >
          <Text class="text-xs text-foreground" style={{ fontWeight: tab.active ? 600 : 500 }}>
            {titleOf(tab.panel)}
          </Text>
        </View>
      )}
      renderPanel={(panel: DockPanel) => (
        <View class="flex-1 bg-card p-3">
          <Text class="text-sm text-card-foreground">{contentOf(panel.id)}</Text>
        </View>
      )}
    />
  );
}

