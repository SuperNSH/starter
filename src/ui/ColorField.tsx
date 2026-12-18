import { linkedSignal, split, token, View } from "nsh";
import type { Accessor, JSX, ViewProps } from "nsh";
import { t } from "nsh/i18n";
import { TextField } from "./Field";
import { Label } from "./Text";
import { classes } from "./Style";

/** A "#rrggbb" colour (the leading # optional, any case), lower-cased; null for anything else. */
export function parseHex(text: string): string | null {
  const match = /^#?([0-9a-fA-F]{6})$/.exec(text.trim());
  return match === null ? null : "#" + match[1].toLowerCase();
}

export interface ColorFieldProps extends ViewProps {
  value: Accessor<string>;
  onChange: (hex: string) => void;
  label: string;
  testID?: string;
}

const COLOR_FIELD_OWN = ["value", "onChange", "label", "testID"] as const;

/** A colour swatch and a hex input; invalid text shows an error and leaves the value as it was. */
export function ColorField(props: ColorFieldProps): JSX.Element {
  const [own, rest] = split(props, COLOR_FIELD_OWN);
  const draft = linkedSignal(() => own.value());
  const parsed = () => parseHex(draft());
  const id = own.testID ?? "color";
  return (
    <View {...rest} class={classes("flex-col gap-1.5", rest.class)}>
      <Label>{own.label}</Label>
      <View class="flex-row items-center gap-2">
        <View testID={`${id}-swatch`} style={{ width: 28, height: 28, borderRadius: 6, borderWidth: 1, borderColor: token("border"), backgroundColor: parsed() ?? (own.value() === "" ? undefined : own.value()) }} />
        <View class="flex-1">
          <TextField
            testID={`${id}-hex`}
            accessibilityLabel={own.label}
            value={draft()}
            onChange={(text) => {
              draft.set(text);
              const next = parseHex(text);
              if (next !== null) own.onChange(next);
            }}
          />
        </View>
      </View>
      {parsed() === null && draft().trim() !== "" ? <Label testID={`${id}-error`}>{t("ui.color.invalid")}</Label> : null}
    </View>
  );
}
