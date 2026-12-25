import { ResizablePanel, ResizablePanelGroup } from "nsh/base";
import type { ResizablePanelGroupProps } from "nsh/base";
import { split, token } from "nsh";
import type { JSX, Signal } from "nsh";
import { t } from "nsh/i18n";
import { classes } from "./Style";
import * as design from "./Design";

export const HANDLE_THUMB_CLASS = "rounded-full bg-muted-foreground opacity-0 transition-opacity group-hover:opacity-60";

export interface ResizablePanelsProps extends Omit<ResizablePanelGroupProps, "axis" | "onResize" | "children"> {
  axis: "horizontal" | "vertical";
  sizes: Signal<number[]>;
  onResize?: (sizes: number[]) => void;
  children?: JSX.Element;
}

const RESIZABLE_OWN = ["axis", "sizes", "onResize", "children"] as const;

export function ResizablePanels(props: ResizablePanelsProps): JSX.Element {
  const [own, rest] = split(props, RESIZABLE_OWN);
  const horizontal = own.axis === "horizontal";
  return (
    <ResizablePanelGroup
      {...rest}
      axis={own.axis}
      onResize={(e) => {
        own.sizes.set(e.sizes);
        own.onResize?.(e.sizes);
      }}
      class={classes("size-full", rest.class)}
      handleClass={horizontal ? "w-1" : "h-1"}
      handleStyle={{ backgroundColor: token("border") }}
      handleAccessibilityLabel={rest.handleAccessibilityLabel ?? t("ui.resizable.resize")}
      handleThumbClass={horizontal ? `h-8 w-1 ${HANDLE_THUMB_CLASS}` : `h-1 w-8 ${HANDLE_THUMB_CLASS}`}
    >
      {own.children}
    </ResizablePanelGroup>
  );
}

export interface ResizablePanelOfProps {
  size?: number;
  minSize?: number;
  maxSize?: number;
  children?: JSX.Element;
}

export function ResizablePanelOf(props: ResizablePanelOfProps): JSX.Element {
  return (
    <ResizablePanel size={props.size} maxSize={props.maxSize} minSize={props.minSize ?? design.layout.panelMin} class="min-w-0 flex-col overflow-hidden">
      {props.children}
    </ResizablePanel>
  );
}
