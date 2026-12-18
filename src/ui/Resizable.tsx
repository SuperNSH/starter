import { ResizablePanel, ResizablePanelGroup } from "nsh/base";
import type { ResizablePanelGroupProps } from "nsh/base";
import { split, token, View } from "nsh";
import type { JSX, Signal } from "nsh";
import { t } from "nsh/i18n";
import { classes } from "./Style";

const HANDLE_THUMB_CLASS = "rounded-full bg-muted-foreground opacity-0 transition-opacity group-hover:opacity-60";

export interface ResizablePanelsProps extends Omit<ResizablePanelGroupProps, "axis" | "onResize" | "children"> {
  axis: "horizontal" | "vertical";
  sizes: Signal<number[]>;
  children?: JSX.Element;
}

const RESIZABLE_OWN = ["axis", "sizes", "children"] as const;

export function ResizablePanels(props: ResizablePanelsProps): JSX.Element {
  const [own, rest] = split(props, RESIZABLE_OWN);
  const horizontal = own.axis === "horizontal";
  return (
    <ResizablePanelGroup
      {...rest}
      axis={own.axis}
      onResize={(e) => own.sizes.set(e.sizes)}
      class={classes("size-full", rest.class)}
      handleClass={horizontal ? "w-1.5" : "h-1.5"}
      handleStyle={{ backgroundColor: token("border") }}
      handleAccessibilityLabel={t("ui.resizable.resize")}
      handleThumbClass={horizontal ? `h-8 w-1 ${HANDLE_THUMB_CLASS}` : `h-1 w-8 ${HANDLE_THUMB_CLASS}`}
    >
      {own.children}
    </ResizablePanelGroup>
  );
}

export interface ResizablePanelOfProps {
  minSize?: number;
  children?: JSX.Element;
}

export function ResizablePanelOf(props: ResizablePanelOfProps): JSX.Element {
  return (
    <ResizablePanel minSize={props.minSize ?? 80} class="min-w-0 flex-col overflow-hidden">
      {props.children}
    </ResizablePanel>
  );
}

export interface FixedPanelProps {
  width: number;
  children?: JSX.Element;
}

export function FixedPanel(props: FixedPanelProps): JSX.Element {
  return (
    <ResizablePanel fixed size={props.width} class="flex-col overflow-hidden">
      <View
        class="h-full flex-col border border-border bg-card"
        style={{ borderWidth: 1, borderStyle: "solid", borderColor: token("border") }}
      >
        {props.children}
      </View>
    </ResizablePanel>
  );
}
