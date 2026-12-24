import { Image, split, Text, token, View } from "nsh";
import { Button as BaseButton } from "nsh/base";
import type { ImageStyle, JSX, ViewProps, ViewStyle } from "nsh";
import { buttonFontSize, buttonHeight } from "./Button";
import { useLook } from "./Glass";
import type { Look } from "./Glass";
import { glassSurface, primaryVeil, SOLID_RADIUS } from "./GlassButton";
import { CHEVRON_DOWN, svgUri } from "./Icons";
import { DropdownMenu } from "./Popups";
import { classes } from "./Style";
import { withAlpha } from "./Tokens";
import * as design from "./Design";
import { LiquidGlass } from "./LiquidGlass";

export interface SplitButtonProps extends ViewProps {
  label: string;
  menuLabel: string;
  onPress: () => void;
  children?: JSX.Element;
}

const SPLIT_OWN = ["label", "menuLabel", "onPress", "children"] as const;

function frame(look: Look): ViewStyle {
  const fill = look === "glass" ? glassSurface(true, "regular", token("primary")) : { backgroundColor: token("primary") };
  return { ...fill, height: buttonHeight("medium"), borderRadius: SOLID_RADIUS, overflow: "hidden" };
}

function insetRing(): ViewStyle {
  return { outlineWidth: design.focus.width, outlineOffset: design.focus.inset, outlineColor: token("primary-foreground") };
}

function wash(alpha: number): ViewStyle {
  return { backgroundColor: withAlpha(token("primary-foreground"), alpha) };
}

export function SplitButton(props: SplitButtonProps): JSX.Element {
  const [own, rest] = split(props, SPLIT_OWN);
  const look = useLook();
  const icon = design.sized(design.icon.splitChevron);
  const side = (padding: number): ViewStyle => ({ alignSelf: "stretch", paddingHorizontal: padding });
  return (
    <View {...rest} class={classes("flex-row items-center self-start", rest.class)} style={[frame(look()), rest.style]}>
      <LiquidGlass inPage radius={SOLID_RADIUS} veil={primaryVeil()} />
      <BaseButton
        accessibilityLabel={own.label}
        onPress={() => own.onPress()}
        class="items-center justify-center"
        style={side(design.sized(design.space.split.side))}
        hoverStyle={wash(design.alpha.splitHover)}
        activeStyle={wash(design.alpha.splitPress)}
        focusVisibleStyle={insetRing()}
      >
        <Text style={{ fontSize: buttonFontSize("medium"), fontWeight: design.weight.semibold, numberOfLines: 1, color: token("primary-foreground") }}>{own.label}</Text>
      </BaseButton>
      <View style={{ width: design.border.hairline, alignSelf: "stretch", marginVertical: design.space.split.ruleInset, ...wash(design.alpha.splitRule) }} />
      <DropdownMenu
        triggerLabel={own.menuLabel}
        trigger={
          <BaseButton
            accessibilityLabel={own.menuLabel}
            class="items-center justify-center"
            style={{ height: buttonHeight("medium"), paddingHorizontal: design.sized(design.space.split.chevron) }}
            hoverStyle={wash(design.alpha.splitHover)}
            activeStyle={wash(design.alpha.splitPress)}
            focusVisibleStyle={insetRing()}
          >
            <Image src={svgUri(CHEVRON_DOWN)} style={{ width: icon, height: icon, tintColor: token("primary-foreground") } as ImageStyle} />
          </BaseButton>
        }
      >
        {own.children}
      </DropdownMenu>
    </View>
  );
}
