import { platform, split, Text, token, View } from "nsh";
import { Button as BaseButton } from "nsh/base";
import type { JSX, ViewProps, ViewStyle } from "nsh";
import { useLook } from "./Glass";
import type { Look } from "./Glass";
import { focusRing, glassSurface, SOLID_RADIUS } from "./GlassButton";
import { classes } from "./Style";
import { withAlpha } from "./Tokens";

const INSET = 3;

export interface ButtonGroupItem {
  label: string;
  selected?: boolean;
  onPress: () => void;
}

export interface ButtonGroupProps extends ViewProps {
  items: readonly ButtonGroupItem[];
  vertical?: boolean;
}

const GROUP_OWN = ["items", "vertical", "children"] as const;

function segmentHeight(): number {
  return platform.desktop ? 26 : 38;
}

function segmentRadius(look: Look): number {
  return look === "glass" ? segmentHeight() / 2 : SOLID_RADIUS - INSET;
}

function frame(look: Look): ViewStyle {
  if (look === "glass") return { ...glassSurface(true, "regular", null), borderRadius: segmentRadius(look) + INSET };
  return { backgroundColor: token("background"), borderWidth: 1, borderColor: token("border"), borderRadius: SOLID_RADIUS };
}

function divider(vertical: boolean): ViewStyle {
  const line = { backgroundColor: withAlpha(token("foreground"), 0.12) };
  return vertical ? { ...line, height: 1, marginHorizontal: 8 } : { ...line, width: 1, marginVertical: 6 };
}

export function ButtonGroup(props: ButtonGroupProps): JSX.Element {
  const [own, rest] = split(props, GROUP_OWN);
  const look = useLook();
  const vertical = () => own.vertical ?? false;
  return (
    <View {...rest} class={classes("self-start", vertical() ? "flex-col" : "flex-row", rest.class)} style={[{ padding: INSET, gap: 2 }, frame(look()), rest.style]}>
      <Each of={own.items as ButtonGroupItem[]} key="index">
        {(item, at) => (
          <>
            <If when={at() > 0}>
              <View style={divider(vertical())} />
            </If>
            <BaseButton
              accessibilityLabel={item().label}
              selected={item().selected ?? false}
              onPress={() => item().onPress()}
              class="flex-row items-center justify-center"
              style={{ height: segmentHeight(), paddingHorizontal: platform.desktop ? 12 : 16, borderRadius: segmentRadius(look()) }}
              hoverStyle={{ backgroundColor: withAlpha(token("foreground"), 0.06) }}
              activeStyle={{ backgroundColor: withAlpha(token("foreground"), 0.12) }}
              selectedStyle={{ backgroundColor: withAlpha(token("primary"), look() === "glass" ? 0.32 : 0.18) }}
              focusVisibleStyle={{ ...focusRing(), outlineOffset: 0 }}
            >
              <Text style={{ fontSize: platform.desktop ? 13 : 15, fontWeight: 500, numberOfLines: 1, color: token("foreground") }}>{item().label}</Text>
            </BaseButton>
          </>
        )}
      </Each>
    </View>
  );
}
