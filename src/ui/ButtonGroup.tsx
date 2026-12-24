import { platform, split, Text, token, View } from "nsh";
import { Button as BaseButton } from "nsh/base";
import type { JSX, ViewProps, ViewStyle } from "nsh";
import { useMaterial } from "./Glass";
import type { Material } from "./Glass";
import { controlFrost, focusRing, glassSurface, selectedPill } from "./GlassButton";
import { classes } from "./Style";
import { raisedPill } from "./Tabs";
import { withAlpha } from "./Tokens";
import * as design from "./Design";
import { LiquidGlass } from "./LiquidGlass";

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
  return design.sized(design.height.groupSegment);
}

function frameRadius(): number {
  return segmentHeight() / 2 + design.space.group.inset + design.border.hairline;
}

function frame(material: Material): ViewStyle {
  const radius = frameRadius();
  if (material === "glass") return { ...glassSurface(true, "regular", null), borderRadius: radius };
  return { ...controlFrost(token("muted"), material), borderWidth: design.border.hairline, borderColor: token("border"), borderRadius: radius };
}

function segmentShape(vertical: boolean, first: boolean, last: boolean): ViewStyle {
  const round = segmentHeight() / 2;
  const start = first ? round : 0;
  const end = last ? round : 0;
  return {
    borderTopLeftRadius: start,
    borderTopRightRadius: vertical ? start : end,
    borderBottomRightRadius: end,
    borderBottomLeftRadius: vertical ? end : start,
  };
}

function divider(vertical: boolean): ViewStyle {
  const line = { backgroundColor: withAlpha(token("foreground"), design.alpha.groupRule) };
  return vertical ? { ...line, height: design.border.hairline, marginHorizontal: design.space.group.ruleInsetAcross } : { ...line, width: design.border.hairline, marginVertical: design.space.group.ruleInsetAlong };
}

export function ButtonGroup(props: ButtonGroupProps): JSX.Element {
  const [own, rest] = split(props, GROUP_OWN);
  const material = useMaterial();
  const vertical = () => own.vertical ?? false;
  return (
    <View {...rest} class={classes("self-start", vertical() ? "flex-col" : "flex-row", rest.class)} style={[{ padding: design.space.group.inset, gap: design.space.group.gap }, frame(material()), rest.style]}>
      <LiquidGlass inPage radius={frameRadius()} />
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
              class="flex-row items-center justify-center transition-colors"
              hitSlop={platform.desktop ? 0 : { top: design.space.hitSlop.groupSegment, bottom: design.space.hitSlop.groupSegment }}
              style={[{ height: segmentHeight(), paddingHorizontal: design.sized(design.space.group.side) }, segmentShape(vertical(), at() === 0, at() === own.items.length - 1)]}
              hoverStyle={{ backgroundColor: withAlpha(token("foreground"), design.alpha.groupHover) }}
              activeStyle={{ backgroundColor: withAlpha(token("foreground"), design.alpha.groupPress) }}
              selectedStyle={material() === "glass" ? { backgroundColor: selectedPill() } : raisedPill()}
              focusVisibleStyle={{ ...focusRing(), outlineOffset: design.focus.flush }}
            >
              <Text style={{ fontSize: design.sized(design.font.groupSegment), fontWeight: design.weight.medium, numberOfLines: 1, color: token("foreground") }}>{item().label}</Text>
            </BaseButton>
          </>
        )}
      </Each>
    </View>
  );
}