import { Text, token, View } from "nsh";
import { Popover } from "nsh/base";
import type { Accessor, JSX, ViewStyle } from "nsh";
import { nativeGlass, popoverGround, shaderGlass, useGlass } from "../Glass";
import { fieldHeight } from "../Field";
import { focusRing, solidControl } from "../GlassButton";
import * as design from "../Design";
import { PopupGlass } from "../LiquidGlass";

const MOTION_CLASS = "shadow-lg transition-all duration-150 ease-out";
const START_CLASS = "opacity-0 scale-95";

export function pillHeight(): number {
  return fieldHeight();
}

function panel(glass: boolean): ViewStyle {
  return {
    ...popoverGround(),
    borderRadius: design.radius.overlay,
    padding: design.space.pill.panel,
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
  return (
    <Popover
      open={props.open()}
      onOpenChange={(e) => props.onOpenChange(e.open && !props.disabled)}
      align="start"
      offset={design.space.popup.pill}
      margin={design.space.popup.margin}
      popupClass={MOTION_CLASS}
      popupStyle={panel(glass())}
      popupStartingClass={START_CLASS}
      popupEndingClass={START_CLASS}
      trigger={
        <View
          accessible
          role="button"
          testID={props.testID}
          accessibilityLabel={props.name}
          accessibilityState={{ disabled: props.disabled, expanded: props.open(), hasPopup: true }}
          class="flex-row self-start items-center justify-center"
          style={[
            solidControl(),
            { height: pillHeight(), paddingHorizontal: design.sized(design.space.pill.side), opacity: props.disabled ? design.opacity.pillDisabled : 1 },
          ]}
          activeStyle={{ opacity: design.opacity.pillPress }}
          focusVisibleStyle={focusRing()}
        >
          <Text style={{ fontSize: design.sized(design.font.pill), color: token("foreground"), numberOfLines: 1 }}>{props.label}</Text>
        </View>
      }
    >
      <PopupGlass />
      {props.children}
    </Popover>
  );
}
