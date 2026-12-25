import { ColorArea, ColorField, ColorPicker, ColorSlider } from "nsh/base";
import { platform, token, View } from "nsh";
import { NativeColorWell } from "starter-native";
import type { Accessor, JSX, Signal } from "nsh";
import { t } from "nsh/i18n";
import { fieldHeight, fieldSurface } from "./Field";
import { nativeFor } from "./Mix";
import { classes } from "./Style";
import * as design from "./Design";

const THUMB_CLASS = "size-4 rounded-full border-2 border-background shadow-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
const HEX_CLASS = classes("px-3 text-foreground transition-colors focus:outline-2 focus:outline-offset-2 focus:outline-ring", platform.desktop ? "text-sm" : "text-base");

export interface ColorPickerOfProps {
  value: Accessor<string>;
  onChange?: (color: string) => void;
  onChangeEnd?: (color: string) => void;
  testID?: string;
  native?: boolean;
}

export function ColorPickerOf(props: ColorPickerOfProps): JSX.Element {
  const write = (color: string) => {
    if (props.onChange) props.onChange(color);
    else (props.value as Signal<string>).set(color);
  };
  return (
    <If
      when={props.native !== false && nativeFor("color")}
      else={
    <ColorPicker
      value={props.value() || null}
      onChange={(e) => write(e.value)}
      onChangeEnd={(e) => props.onChangeEnd?.(e.value)}
      testID={props.testID}
      class="flex-col gap-3"
    >
      <ColorArea
        accessibilityLabel={t("ui.color.area")}
        class="flex-1 rounded-(--radius-control)"
        style={{ minHeight: design.height.colorArea }}
        panelClass="rounded-(--radius-control) border border-border"
        thumbClass={THUMB_CLASS}
      />
      <ColorSlider
        accessibilityLabel={t("ui.color.hue")}
        channel="hue"
        colorSpace="hsb"
        class="justify-center"
        style={{ height: design.height.swatch }}
        trackStyle={{ height: design.height.dot, borderRadius: design.radius.pill }}
        thumbClass={THUMB_CLASS}
      />
      <ColorField
        accessibilityLabel={t("ui.color.hex")}
        format="hex"
        class={HEX_CLASS}
        style={{ ...fieldSurface(), height: fieldHeight() }}
      />
    </ColorPicker>
      }
    >
      {() => (
        <View class="flex-row">
          <NativeColorWell
            value={props.value() || token("foreground")}
            label={t("ui.color.picker")}
            testID={props.testID}
            onChange={(e) => {
              write(e.color);
              props.onChangeEnd?.(e.color);
            }}
          />
        </View>
      )}
    </If>
  );
}
