import { Image, View, token, type JSX } from "nsh";
import { Button as BaseButton } from "nsh/base";
import { useGlass } from "./Glass";
import { BACK, CHEVRON_RIGHT, svgUri } from "./Icons";
import { withAlpha } from "./Tokens";
import { glassSurface } from "./GlassButton";

function NavHalf(props: { svg: string; label: string; disabled: boolean; onPress: () => void; testID: string }): JSX.Element {
  return (
    <BaseButton
      testID={props.testID}
      accessibilityLabel={props.label}
      disabled={props.disabled}
      onPress={props.onPress}
      class="flex-row items-center justify-center rounded-full"
      style={{ width: 29, height: 29 }}
      hoverStyle={props.disabled ? undefined : { backgroundColor: withAlpha(token("foreground"), 0.1) }}
      activeStyle={props.disabled ? undefined : { backgroundColor: withAlpha(token("foreground"), 0.16) }}
    >
      <Image
        src={svgUri(props.svg)}
        style={{
          width: 14,
          height: 14,
          tintColor: props.disabled ? withAlpha(token("muted-foreground"), 0.45) : token("foreground"),
        }}
      />
    </BaseButton>
  );
}

export interface NavPillProps {
  canBack: boolean;
  canForward: boolean;
  onBack: () => void;
  onForward: () => void;
  backLabel?: string;
  forwardLabel?: string;
}

export function NavPill(props: NavPillProps): JSX.Element {
  const glass = useGlass();
  return (
    <View
      class="flex-row items-center rounded-full"
      style={{
        height: 35,
        padding: 2,
        gap: 2,
        ...glassSurface(glass(), "regular", null),
      }}
    >
      <NavHalf testID="settings-back" svg={BACK} label={props.backLabel ?? "Back"} disabled={!props.canBack} onPress={props.onBack} />
      <NavHalf
        testID="settings-forward"
        svg={CHEVRON_RIGHT}
        label={props.forwardLabel ?? "Forward"}
        disabled={!props.canForward}
        onPress={props.onForward}
      />
    </View>
  );
}
