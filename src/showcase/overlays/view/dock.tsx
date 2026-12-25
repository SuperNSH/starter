import type { DockAreaLayout, DockAreaRef, DockNode, DockPlacement } from "nsh/base";
import { View, signal, windowSize } from "nsh";
import type { JSX } from "nsh";
import { t, type TranslationKey } from "nsh/i18n";
import { Button, ChoiceButton } from "../../../ui/Button";
import { Caption as SmallText, RowLabel } from "../../../ui/Text";
import { TreeOf, treeRow } from "../../../ui/Tree";
import { readSaid, sayKeyed, sayWith, type Said } from "../said";
import { Caption, Row, StatusLine } from "./common";
import { DockWorkspace } from "../../../ui/Dock";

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

const PANELS = ["files", "readme", "main", "preview", "terminal"];

const COMPACT_BELOW = 600;

const FILES = [treeRow("src", "src", [treeRow("src/main.rs", "main.rs"), treeRow("src/lib.rs", "lib.rs")]), treeRow("Cargo.toml", "Cargo.toml")];

function FilesPanel(): JSX.Element {
  const expanded = signal(["src"]);
  const selected = signal("src/main.rs");
  return (
    <View class="flex-1 flex-col p-1">
      <TreeOf items={FILES} expanded={expanded} selected={selected} testID="dock-files" />
    </View>
  );
}

function panelBody(panel: string): JSX.Element {
  if (panel === "files") return <FilesPanel />;
  if (panel === "terminal") {
    return (
      <View class="flex-1 flex-col gap-1 p-3">
        <SmallText class="font-mono text-foreground">$ cargo test</SmallText>
        <SmallText class="font-mono">   Compiling nsh-starter v0.1.0</SmallText>
        <SmallText class="font-mono text-foreground">        Finished in 1.9s</SmallText>
      </View>
    );
  }
  if (panel === "preview") {
    return (
      <View class="flex-1 items-center justify-center gap-1">
        <RowLabel>{t("overlays.dock.live_preview")}</RowLabel>
        <SmallText>{t("overlays.dock.live_preview_note")}</SmallText>
      </View>
    );
  }
  return (
    <View class="flex-1 flex-col gap-1 p-4">
      <SmallText class="font-mono text-foreground">{panel === "readme" ? "# Workspace" : "fn main() { run(app); }"}</SmallText>
      <SmallText>{t("overlays.dock.panel_note")}</SmallText>
    </View>
  );
}

export function DockSection(): JSX.Element {
  const layout = signal<DockAreaLayout>(initialLayout());
  const status = signal<Note>({ kind: "none" });
  const width = signal(windowSize().width);
  const compact = () => width() < COMPACT_BELOW;
  const docked = (side: "left" | "bottom") => !compact() && layout()[side]?.open !== false;
  let area: DockAreaRef | undefined;
  const panels = () => PANELS.map((key) => ({ key, title: t(title(key)), content: () => panelBody(key) }));
  return (
    <View class="flex-col gap-3" onLayout={({ bounds }) => width.set(bounds.size.width)}>
      <View class="flex-row flex-wrap items-center gap-2">
        <ChoiceButton name={t("overlays.dock.toggle_files")} selected={docked("left")} onPress={() => area?.toggleDock("left")}>
          {t("overlays.dock.files")}
        </ChoiceButton>
        <ChoiceButton name={t("overlays.dock.toggle_terminal")} selected={docked("bottom")} onPress={() => area?.toggleDock("bottom")}>
          {t("overlays.dock.terminal")}
        </ChoiceButton>
        <View class="flex-1" />
        <Button variant="ghost" size="small" onPress={() => layout.set(initialLayout())}>
          {t("overlays.dock.reset")}
        </Button>
      </View>
      <Caption note="overlays.dock.note" />
      <DockWorkspace
        class="flex-1 overflow-hidden rounded-(--radius-card-inner) border border-border bg-card"
        style={{ height: 360 }}
        ref={(node) => {
          area = node;
        }}
        panels={panels()}
        layout={layout}
        handleLabel="Resize panels"
        dockTitle={(placement) => t(title(dockName(placement)))}
        empty={t("overlays.dock.empty")}
        onLayoutChange={(next) => status.set({ kind: "layout", center: next.center })}
        onPanelActiveChange={(panel, active) => {
          if (active) status.set({ kind: "said", said: sayKeyed("overlays.dock.showing", title(panel)) });
        }}
        onPanelRemove={(panel) => status.set({ kind: "said", said: sayKeyed("overlays.dock.closed", title(panel)) })}
      />
      <Row>
        <StatusLine>{readSaid(sayWith("overlays.dock.layout", describe(layout().center)))}</StatusLine>
        <StatusLine>{statusText(status())}</StatusLine>
      </Row>
    </View>
  );
}
