import { DockArea } from "nsh/base";
import type { DockAreaLayout, DockAreaRef, DockInfo, DockNode, DockPanel, DockPlacement, DockTab } from "nsh/base";
import { Text, View, signal, token } from "nsh";
import type { JSX } from "nsh";
import { t, type TranslationKey } from "nsh/i18n";
import { Button } from "../../../ui/Button";
import { monoFamily } from "../../../ui/Text";
import { backdrop } from "../../../ui/Tokens";
import { readSaid, sayKeyed, sayWith, type Said } from "../said";
import { Caption, StatusLine } from "./common";

type Note = { kind: "none" } | { kind: "layout"; center: DockNode } | { kind: "said"; said: Said };

function title(panel: string): TranslationKey {
  switch (panel) {
    case "files":
      return "overlays.dock.files";
    case "readme":
      return "overlays.dock.readme";
    case "main":
      return "overlays.dock.main";
    case "preview":
      return "overlays.dock.preview";
    case "terminal":
      return "overlays.dock.terminal";
    default:
      return "overlays.dock.unknown";
  }
}

function dockName(placement: DockPlacement): string {
  switch (placement) {
    case "left":
      return "files";
    case "bottom":
      return "terminal";
    case "right":
      return "right";
    case "center":
      return "center";
  }
}

function initialLayout(): DockAreaLayout {
  return {
    center: {
      type: "split",
      axis: "horizontal",
      children: [
        { type: "tabs", panels: ["readme", "main"], activeIndex: 1 },
        { type: "tabs", panels: ["preview"] },
      ],
    },
    left: { layout: { type: "tabs", panels: ["files"] }, size: 200 },
    bottom: { layout: { type: "tabs", panels: ["terminal"] }, size: 160 },
  };
}

function describe(node: DockNode): string {
  if (node.type === "tabs") return "[" + node.panels.map((panel) => t(title(panel))).join(", ") + "]";
  const parts = node.children.map(describe).join(" ");
  return (node.axis === "horizontal" ? "row" : "column") + "(" + parts + ")";
}

function statusText(note: Note): string {
  if (note.kind === "none") return "";
  if (note.kind === "layout") return describe(note.center);
  return readSaid(note.said);
}

const FILES = ["src/", "src/app.rs", "src/lib.rs", "Cargo.toml"];

function panelBody(panel: string): JSX.Element {
  if (panel === "files") {
    return (
      <View class="flex-1 flex-col gap-1 p-2">
        {FILES.map((name) => (
          <View testID="dock-file-row" class="h-7 flex-row items-center gap-2 rounded-(--radius) px-2 hover:bg-accent">
            <Text class="text-xs text-foreground" style={{ fontFamily: monoFamily() }}>
              {name}
            </Text>
          </View>
        ))}
      </View>
    );
  }
  if (panel === "terminal") {
    return (
      <View class="flex-1 flex-col gap-1 p-3">
        <Text class="text-xs text-foreground" style={{ fontFamily: monoFamily() }}>$ cargo test</Text>
        <Text class="text-xs text-muted-foreground" style={{ fontFamily: monoFamily() }}>   Compiling nsh-starter v0.1.0</Text>
        <Text class="text-xs text-primary" style={{ fontFamily: monoFamily() }}>        Finished in 1.9s</Text>
      </View>
    );
  }
  if (panel === "preview") {
    return (
      <View class="flex-1 items-center justify-center gap-1">
        <Text class="text-sm font-semibold text-foreground">{t("overlays.dock.live_preview")}</Text>
        <Text class="text-xs text-muted-foreground">{t("overlays.dock.live_preview_note")}</Text>
      </View>
    );
  }
  return (
    <View class="flex-1 flex-col gap-1 p-4">
      <Text class="text-xs text-foreground" style={{ fontFamily: monoFamily() }}>
        {panel === "readme" ? "# Workspace" : "fn main() { run(app); }"}
      </Text>
      <Text class="text-xs text-muted-foreground">{t("overlays.dock.panel_note")}</Text>
    </View>
  );
}

export function DockSection(): JSX.Element {
  const layout = signal<DockAreaLayout>(initialLayout());
  const status = signal<Note>({ kind: "none" });
  let area: DockAreaRef | undefined;
  return (
    <View class="flex-col gap-3">
      <View class="flex-row flex-wrap gap-2">
        <Button variant="outline" onPress={() => layout.set(initialLayout())}>
          {t("overlays.dock.reset")}
        </Button>
        <Button variant="ghost" onPress={() => area?.toggleDock("left")}>
          {t("overlays.dock.toggle_files")}
        </Button>
        <Button variant="ghost" onPress={() => area?.toggleDock("bottom")}>
          {t("overlays.dock.toggle_terminal")}
        </Button>
      </View>
      <Caption note="overlays.dock.note" />
      <View class="flex-1 overflow-hidden rounded-(--radius) border border-border bg-card" style={{ height: 420 }}>
        <DockArea
          ref={(node) => {
            area = node;
          }}
          layout={layout()}
          onLayoutChange={(e) => {
            status.set({ kind: "layout", center: e.layout.center });
            layout.set(e.layout);
          }}
          onPanelActiveChange={(e) => {
            if (e.active) status.set({ kind: "said", said: sayKeyed("overlays.dock.showing", title(e.panel)) });
          }}
          onPanelRemove={(e) => status.set({ kind: "said", said: sayKeyed("overlays.dock.closed", title(e.panel)) })}
          handleAccessibilityLabel="Resize panels"
          handleStyle={{ backgroundColor: token("border") }}
          handleThumbStyle={{ height: 20, width: 3, borderRadius: 999, backgroundColor: token("muted-foreground") }}
          groupStyle={{ flex: 1, backgroundColor: token("card") }}
          tabBarStyle={{ flexDirection: "row", gap: 4, borderBottomWidth: 1, borderColor: token("border") }}
          contentStyle={{ flex: 1, overflow: "hidden" }}
          dockStyle={{ backgroundColor: token("card") }}
          drawerStyle={{ borderRightWidth: 1, borderColor: token("border"), backgroundColor: token("card") }}
          sheetStyle={{
            borderTopLeftRadius: token("radius"),
            borderTopRightRadius: token("radius"),
            borderTopWidth: 1,
            borderColor: token("border"),
            backgroundColor: token("card"),
          }}
          backdropStyle={{ backgroundColor: backdrop() }}
          renderTab={(tab: DockTab) => (
            <View testID={"tab-" + tab.panel} class="h-9 flex-row items-center px-3">
              <Text class={tab.active ? "text-xs font-semibold text-foreground" : "text-xs font-medium text-muted-foreground"}>
                {t(title(tab.panel))}
              </Text>
              <View class="h-[2px] w-full rounded-full bg-primary" style={{ opacity: tab.active ? 1 : 0 }} />
            </View>
          )}
          renderPanel={(panel: DockPanel) => panelBody(panel.id)}
          renderDock={(dock: DockInfo) => (
            <View class="h-8 flex-row items-center border-b border-border px-2">
              <Text class="text-xs font-semibold text-muted-foreground">{t(title(dockName(dock.placement)))}</Text>
            </View>
          )}
          renderEmpty={() => (
            <View class="flex-1 items-center justify-center">
              <Text class="text-sm text-muted-foreground">{t("overlays.dock.empty")}</Text>
            </View>
          )}
        />
      </View>
      <StatusLine>{statusText(status())}</StatusLine>
      <StatusLine>{readSaid(sayWith("overlays.dock.layout", describe(layout().center)))}</StatusLine>
    </View>
  );
}
