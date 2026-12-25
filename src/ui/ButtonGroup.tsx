import { platform, split, Text, token, View } from "nsh";
import { Button as BaseButton } from "nsh/base";
import type { JSX, ViewProps, ViewStyle } from "nsh";
import { useMaterial } from "./Glass";
import type { Material } from "./Glass";
import { controlFrost, glassSurface, selectedPill } from "./GlassButton";
import { trackHeight } from "./Segmented";
import { focusRing, hoverWash, pressWash } from "./State";
import { classes } from "./Style";
import { raisedPill } from "./Tabs";
import { withAlpha } from "./Tokens";
import * as design from "./Design";
import { LiquidGlass } from "./LiquidGlass";

export interface ButtonGroupItem {
  label: string;
  selected: boolean;
  onPress: () => void;
}

export interface ButtonGroupProps extends ViewProps {
  items: readonly ButtonGroupItem[];
  vertical?: boolean;
}

const GROUP_OWN = ["items", "vertical", "children"] as const;

function segmentHeight(): number {
  return design.sized(design.height.control.small);
}

function frameRadius(vertical: boolean): number {
  return vertical ? segmentHeight() / 2 + design.space.inset + design.border.hairline : trackHeight() / 2;
}

function frame(material: Material, vertical: boolean): ViewStyle {
  const radius = frameRadius(vertical);
  if (material === "glass") return { ...glassSurface(true, "regular", null), borderRadius: radius };
  return { ...controlFrost(token("muted"), material), borderWidth: design.border.hairline, borderColor: token("border"), borderRadius: radius };
}

function divider(vertical: boolean, besidePill: boolean): ViewStyle {
  const line = { backgroundColor: besidePill ? "transparent" : withAlpha(token("foreground"), design.alpha.soft) };
  return vertical ? { ...line, height: design.border.hairline, marginHorizontal: design.space.sm } : { ...line, width: design.border.hairline, marginVertical: design.space.sm };
}

export function ButtonGroup(props: ButtonGroupProps): JSX.Element {
  const [own, rest] = split(props, GROUP_OWN);
  const material = useMaterial();
  const vertical = () => own.vertical ?? false;
  return (
    <View {...rest} class={classes("self-start", vertical() ? "flex-col" : "flex-row", rest.class)} style={[{ height: vertical() ? undefined : trackHeight(), padding: design.space.inset, gap: design.space.tight }, frame(material(), vertical()), rest.style]}>
      <LiquidGlass inPage radius={frameRadius(vertical())} />
      <Each of={own.items as ButtonGroupItem[]} key="index">
        {(item, at) => (
          <>
            <If when={at() > 0}>
              <View style={divider(vertical(), item().selected || own.items[at() - 1].selected)} />
            </If>
            <BaseButton
              accessibilityLabel={item().label}
              selected={item().selected}
              onPress={() => item().onPress()}
              class="flex-row items-center justify-center transition-colors"
              hitSlop={platform.desktop ? 0 : { top: design.space.xs, bottom: design.space.xs }}
              style={{ height: vertical() ? segmentHeight() : undefined, alignSelf: "stretch", paddingHorizontal: design.sized(design.space.side), borderRadius: segmentHeight() / 2 }}
              hoverStyle={item().selected ? {} : hoverWash()}
              activeStyle={pressWash()}
              selectedStyle={material() === "glass" ? { backgroundColor: selectedPill() } : raisedPill()}
              focusVisibleStyle={focusRing(0)}
            >
              <Text style={{ fontSize: design.sized(design.font.control), fontWeight: design.weight.medium, numberOfLines: 1, color: token("foreground") }}>{item().label}</Text>
            </BaseButton>
          </>
        )}
      </Each>
    </View>
  );
}