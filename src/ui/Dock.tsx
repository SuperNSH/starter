import { DockArea } from "nsh/base";
import type { DockAreaLayout, DockAreaRef, DockInfo, DockPanel, DockPlacement, DockTab } from "nsh/base";
import { split, token, View } from "nsh";
import { t } from "nsh/i18n";
import { PageHold } from "./Layout";
import { HANDLE_THUMB_CLASS } from "./Resizable";
import { classes } from "./Style";
import { Body, Label, Muted } from "./Text";
import { backdrop } from "./Tokens";
import * as design from "./Design";
import type { JSX, Signal, ViewProps, ViewStyle } from "nsh";

const SETTLES = 800;

// why: nsh's dock reveals its active tab when it mounts, which scrolls every parent.
export function DockFrame(props: ViewProps): JSX.Element {
  const [own, rest] = split(props, ["children"] as const);
  PageHold()(SETTLES);
  return <View {...rest}>{own.children}</View>;
}

export interface DockPanelSpec {
  key: string;
  title: string;
  content: string | (() => JSX.Element);
}

export interface DockWorkspaceProps {
  panels: DockPanelSpec[];
  layout: Signal<DockAreaLayout>;
  ref?: (area: DockAreaRef) => void;
  handleLabel?: string;
  dockTitle?: (placement: DockPlacement) => string;
  empty?: string;
  onLayoutChange?: (layout: DockAreaLayout) => void;
  onPanelActiveChange?: (panel: string, active: boolean) => void;
  onPanelRemove?: (panel: string) => void;
  class?: string;
  style?: ViewStyle;
}

const DOCK_OWN = ["panels", "layout", "ref", "handleLabel", "dockTitle", "empty", "onLayoutChange", "onPanelActiveChange", "onPanelRemove"] as const;

function ground(): ViewStyle {
  return { backgroundColor: token("card") };
}

export function DockWorkspace(props: DockWorkspaceProps): JSX.Element {
  const [own, rest] = split(props, DOCK_OWN);
  const titleOf = (key: string) => own.panels.find((panel) => panel.key === key)?.title ?? key;
  const contentOf = (key: string) => own.panels.find((panel) => panel.key === key)?.content;
  const body = (key: string): JSX.Element => {
    const content = contentOf(key);
    if (typeof content === "function") return content();
    return (
      <View class="flex-1 bg-card p-3">
        <Body>{String(contentOf(key) ?? "")}</Body>
      </View>
    );
  };
  return (
    <DockFrame class={classes("size-full", rest.class)} style={rest.style}>
      <DockArea
        ref={(area) => own.ref?.(area)}
        layout={own.layout()}
        onLayoutChange={(e) => {
          own.onLayoutChange?.(e.layout);
          own.layout.set(e.layout);
        }}
        onPanelActiveChange={(e) => own.onPanelActiveChange?.(e.panel, e.active)}
        onPanelRemove={(e) => own.onPanelRemove?.(e.panel)}
        handleAccessibilityLabel={own.handleLabel ?? t("ui.resizable.resize")}
        class="size-full"
        groupStyle={[{ flex: 1 }, ground()]}
        tabBarClass="flex-row items-center gap-1 border-b border-border bg-card px-2 h-9"
        tabClass="h-full flex-row items-center justify-center rounded-t-(--radius-control) px-3 hover:bg-foreground/6 active:bg-foreground/12 focus:outline-2 focus:-outline-offset-2 focus:outline-ring selected:bg-foreground/16 selected:hover:bg-foreground/16"
        handleClass="w-1 bg-border"
        handleThumbClass={`h-8 w-1 ${HANDLE_THUMB_CLASS}`}
        contentStyle={{ flex: 1, overflow: "hidden" }}
        dockStyle={ground()}
        drawerStyle={{ borderRightWidth: design.border.hairline, borderColor: token("border"), ...ground() }}
        sheetStyle={{
          borderTopLeftRadius: design.radius.overlay,
          borderTopRightRadius: design.radius.overlay,
          borderTopWidth: design.border.hairline,
          borderColor: token("border"),
          ...ground(),
        }}
        backdropStyle={{ backgroundColor: backdrop() }}
        renderTab={(tab: DockTab) => (
          <View testID={"tab-" + tab.panel} class="h-full flex-row items-center justify-center">
            <Label style={{ color: tab.active ? token("foreground") : token("muted-foreground") }}>{titleOf(tab.panel)}</Label>
          </View>
        )}
        renderPanel={(panel: DockPanel) => body(panel.id)}
        renderDock={
          own.dockTitle
            ? (dock: DockInfo) => (
                <View class="h-8 flex-row items-center border-b border-border px-2">
                  <Label class="text-muted-foreground">{own.dockTitle?.(dock.placement) ?? ""}</Label>
                </View>
              )
            : undefined
        }
        renderEmpty={
          own.empty === undefined
            ? undefined
            : () => (
                <View class="flex-1 items-center justify-center">
                  <Muted>{own.empty ?? ""}</Muted>
                </View>
              )
        }
      />
    </DockFrame>
  );
}
