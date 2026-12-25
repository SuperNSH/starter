import { Image, split, Text, token, View } from "nsh";
import { Button as BaseButton } from "nsh/base";
import type { ImageStyle, JSX, ViewProps, ViewStyle } from "nsh";
import { buttonFontSize, buttonHeight } from "./Button";
import { useLook } from "./Glass";
import type { Look } from "./Glass";
import { glassSurface, primaryVeil, SOLID_RADIUS } from "./GlassButton";
import { CHEVRON_DOWN, svgUri } from "./Icons";
import { DropdownMenu } from "./Popups";
import { focusRing, hoverDim, pressDim } from "./State";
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
  return { ...focusRing(design.focus.inset), outlineColor: token("primary-foreground") };
}

export function SplitButton(props: SplitButtonProps): JSX.Element {
  const [own, rest] = split(props, SPLIT_OWN);
  const look = useLook();
  const icon = design.sized(design.icon.control);
  const side = (padding: number): ViewStyle => ({ alignSelf: "stretch", paddingHorizontal: padding });
  return (
    <View {...rest} class={classes("flex-row items-center self-start", rest.class)} style={[frame(look()), rest.style]} hoverStyle={hoverDim()}>
      <LiquidGlass inPage radius={SOLID_RADIUS} veil={primaryVeil()} />
      <BaseButton
        accessibilityLabel={own.label}
        onPress={() => own.onPress()}
        class="items-center justify-center"
        style={side(design.space.lg)}
        activeStyle={pressDim()}
        focusVisibleStyle={insetRing()}
      >
        <Text style={{ fontSize: buttonFontSize("medium"), fontWeight: design.weight.medium, numberOfLines: 1, color: token("primary-foreground") }}>{own.label}</Text>
      </BaseButton>
      <View style={{ width: design.border.hairline, alignSelf: "stretch", marginVertical: design.space.sm, backgroundColor: withAlpha(token("primary-foreground"), design.alpha.quarter) }} />
      <DropdownMenu
        triggerLabel={own.menuLabel}
        trigger={
          <BaseButton
            accessibilityLabel={own.menuLabel}
            class="items-center justify-center"
            style={{ height: buttonHeight("medium"), paddingHorizontal: design.sized(design.space.chevron) }}
            activeStyle={pressDim()}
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
