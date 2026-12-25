import { token } from "nsh";
import { Popover } from "nsh/base";
import type { Accessor, JSX, ViewStyle } from "nsh";
import { nativeGlass, popoverGround, popupWindowsProps, shaderGlass, useGlass } from "../Glass";
import * as design from "../Design";
import { PopupGlass } from "../LiquidGlass";
import { usePace } from "../Motion";
import { PopupTriggerFrame } from "../Popups";

const MOTION_CLASS = "shadow-overlay transition-opacity ease-out";
const START_CLASS = "opacity-0";

function panel(glass: boolean): ViewStyle {
  return {
    ...popoverGround(),
    borderRadius: design.radius.overlay,
    padding: design.space.md,
    borderWidth: glass && (nativeGlass() || shaderGlass()) ? 0 : design.border.hairline,
    borderColor: token("border"),
  };
}

export interface PillPopoverProps {
  label: string;
  name: string;
  open: Accessor<boolean>;
  onOpenChange: (open: boolean) => void;
  disabled?: boolean;
  testID?: string;
  children?: JSX.Element;
}

export function PillPopover(props: PillPopoverProps): JSX.Element {
  const glass = useGlass();
  const pace = usePace();
  return (
    <Popover
      open={props.open()}
      onOpenChange={(e) => props.onOpenChange(e.open && !props.disabled)}
      align="start"
      offset={design.space.sm}
      margin={design.space.sm}
      popupClass={MOTION_CLASS}
      popupStyle={{ ...panel(glass()), transitionDuration: pace("fast") }}
      popupWindows={popupWindowsProps()}
      popupStartingClass={START_CLASS}
      popupEndingClass={START_CLASS}
      trigger={
        <PopupTriggerFrame
          accessible
          role="button"
          testID={props.testID}
          accessibilityLabel={props.name}
          accessibilityValue={{ text: props.label }}
          accessibilityState={{ disabled: props.disabled, expanded: props.open(), hasPopup: true }}
          disabled={props.disabled}
          class="self-start"
          summary={props.label}
          chevron
        />
      }
    >
      <PopupGlass />
      {props.children}
    </Popover>
  );
}
