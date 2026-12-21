import { ColorArea, ColorField, ColorPicker, ColorSlider, ColorSwatch } from "nsh/base";
import { split, token, View } from "nsh";
import { NativeColorWell } from "starter-native";
import type { JSX, Signal } from "nsh";
import { t } from "nsh/i18n";
import { focusRing } from "./Button";
import { fieldHeight } from "./Field";
import { nativeFor } from "./Mix";

const THUMB_CLASS = "size-4 rounded-full border-2 border-background shadow-sm";

export interface ColorPickerOfProps {
  value: Signal<string>;
  onChangeEnd?: (color: string) => void;
  testID?: string;
  native?: boolean;
}

export function ColorPickerOf(props: ColorPickerOfProps): JSX.Element {
  return (
    <If
      when={props.native !== false && nativeFor("color")}
      else={
    <ColorPicker
      value={props.value()}
      onChange={(e) => props.value.set(e.value)}
      onChangeEnd={(e) => props.onChangeEnd?.(e.value)}
      testID={props.testID}
      class="flex-col gap-3"
    >
      <ColorArea
        accessibilityLabel={t("ui.color.area")}
        class="flex-1 rounded-(--radius)"
        style={{ minHeight: 140 }}
        panelClass="rounded-md border border-border"
        thumbClass={THUMB_CLASS}
      />
      <ColorSlider
        accessibilityLabel={t("ui.color.hue")}
        channel="hue"
        colorSpace="hsb"
        class="justify-center"
        style={{ height: 16 }}
        trackStyle={{ height: 10, borderRadius: 999 }}
        thumbClass={THUMB_CLASS}
      />
      <ColorField
        accessibilityLabel={t("ui.color.hex")}
        format="hex"
        class="rounded-(--radius) border border-input bg-background px-3 text-sm text-foreground"
        style={{ height: fieldHeight() }}
      />
    </ColorPicker>
      }
    >
      {() => (
        <View class="flex-row">
          <NativeColorWell
            value={props.value()}
            testID={props.testID}
            onChange={(e) => {
              props.value.set(e.color);
              props.onChangeEnd?.(e.color);
            }}
          />
        </View>
      )}
    </If>
  );
}

export interface ColorSwatchOfProps {
  color: string;
  selected: boolean;
  testID?: string;
}

const SWATCH_OWN = ["color", "selected", "testID"] as const;

export function ColorSwatchOf(props: ColorSwatchOfProps): JSX.Element {
  const [own, rest] = split(props, SWATCH_OWN);
  return (
    <ColorSwatch
      {...rest}
      color={own.color}
      accessibilityLabel={t("ui.color.saved")}
      testID={own.testID}
      class="rounded-full"
      selectedStyle={focusRing()}
      style={{
        width: 28,
        height: 28,
        borderWidth: own.selected ? 2 : 0,
        borderStyle: "solid",
        borderColor: token("ring"),
      }}
    />
  );
}
