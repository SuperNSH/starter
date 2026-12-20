import { platform, Text, token, View } from "nsh";
import { Popover } from "nsh/base";
import type { Accessor, JSX, ViewStyle } from "nsh";
import { nativeGlass, popoverGround, useGlass } from "../Glass";
import { glassSurface } from "../GlassButton";
import { withAlpha } from "../Tokens";

const MOTION_CLASS = "shadow-lg transition-all duration-150 ease-out";
const START_CLASS = "opacity-0 scale-95";

export function pillHeight(): number {
  return platform.desktop ? 32 : 40;
}

function panel(): ViewStyle {
  return {
    ...popoverGround(),
    borderRadius: platform.desktop ? 20 : 28,
    padding: platform.desktop ? 12 : 14,
    borderWidth: nativeGlass() ? 0 : 1,
    borderColor: withAlpha(token("foreground"), 0.08),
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
      offset={8}
      margin={8}
      popupClass={MOTION_CLASS}
      popupStyle={panel()}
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
            { height: pillHeight(), paddingHorizontal: platform.desktop ? 12 : 14, borderRadius: pillHeight() / 2, opacity: props.disabled ? 0.4 : 1 },
            glassSurface(glass(), "regular", null),
          ]}
          activeStyle={{ opacity: 0.7 }}
        >
          <Text style={{ fontSize: platform.desktop ? 15 : 17, color: token("foreground"), numberOfLines: 1 }}>{props.label}</Text>
        </View>
      }
    >
      {props.children}
    </Popover>
  );
}
