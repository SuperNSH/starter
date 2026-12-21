import { Image, platform, split, Text, token, View } from "nsh";
import { Button as BaseButton } from "nsh/base";
import type { ImageStyle, JSX, ViewProps, ViewStyle } from "nsh";
import { buttonFontSize, buttonHeight } from "./Button";
import { useLook } from "./Glass";
import type { Look } from "./Glass";
import { focusRing, glassSurface, SOLID_RADIUS } from "./GlassButton";
import { CHEVRON_DOWN, svgUri } from "./Icons";
import { DropdownMenu } from "./Popups";
import { classes } from "./Style";
import { withAlpha } from "./Tokens";

export interface SplitButtonProps extends ViewProps {
  label: string;
  menuLabel: string;
  onPress: () => void;
  children?: JSX.Element;
}

const SPLIT_OWN = ["label", "menuLabel", "onPress", "children"] as const;

function radius(look: Look): number {
  return look === "glass" ? buttonHeight("medium") / 2 : SOLID_RADIUS;
}

function frame(look: Look): ViewStyle {
  const fill = look === "glass" ? glassSurface(true, "regular", token("primary")) : { backgroundColor: token("primary") };
  return { ...fill, height: buttonHeight("medium"), borderRadius: radius(look) };
}

function wash(alpha: number): ViewStyle {
  return { backgroundColor: withAlpha(token("primary-foreground"), alpha) };
}

export function SplitButton(props: SplitButtonProps): JSX.Element {
  const [own, rest] = split(props, SPLIT_OWN);
  const look = useLook();
  const icon = platform.desktop ? 16 : 20;
  const side = (padding: number): ViewStyle => ({ alignSelf: "stretch", paddingHorizontal: padding, borderRadius: radius(look()) });
  return (
    <View {...rest} class={classes("flex-row items-center self-start", rest.class)} style={[frame(look()), rest.style]}>
      <BaseButton
        accessibilityLabel={own.label}
        onPress={() => own.onPress()}
        class="items-center justify-center"
        style={side(platform.desktop ? 16 : 20)}
        hoverStyle={wash(0.08)}
        activeStyle={wash(0.16)}
        focusVisibleStyle={focusRing()}
      >
        <Text style={{ fontSize: buttonFontSize("medium"), fontWeight: look() === "glass" ? 600 : 500, numberOfLines: 1, color: token("primary-foreground") }}>{own.label}</Text>
      </BaseButton>
      <View style={{ width: 1, alignSelf: "stretch", marginVertical: 8, ...wash(0.25) }} />
      <DropdownMenu
        triggerLabel={own.menuLabel}
        trigger={
          <BaseButton
            accessibilityLabel={own.menuLabel}
            class="items-center justify-center"
            style={{ height: buttonHeight("medium"), paddingHorizontal: platform.desktop ? 9 : 13, borderRadius: radius(look()) }}
            hoverStyle={wash(0.08)}
            activeStyle={wash(0.16)}
            focusVisibleStyle={focusRing()}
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
