import { focusRing } from "./Button";
import { fieldHeight } from "./Field";
import { PopupTriggerFrame } from "./Popups";
import type { PopupTriggerFrameProps } from "./Popups";
import { split } from "nsh";
import type { JSX } from "nsh";

export interface SelectTriggerProps extends Omit<PopupTriggerFrameProps, "summary" | "muted" | "chevron"> {
  title: string | undefined;
  placeholder: string;
}

const OWN = ["title", "placeholder"] as const;

export function SelectTrigger(props: SelectTriggerProps): JSX.Element {
  const [own, rest] = split(props, OWN);
  return (
    <PopupTriggerFrame
      {...rest}
      summary={own.title ?? own.placeholder}
      muted={own.title === undefined}
      chevron
      style={[{ minHeight: fieldHeight() }, rest.style]}
      focusVisibleStyle={[focusRing(), rest.focusVisibleStyle]}
    />
  );
}
