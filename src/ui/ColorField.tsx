import { linkedSignal, split, Text, token, View } from "nsh";
import type { Accessor, JSX, ViewProps } from "nsh";
import { t } from "nsh/i18n";
import { fieldHeight, TextField } from "./Field";
import { Label } from "./Text";
import { classes } from "./Style";
import * as design from "./Design";

export function parseHex(text: string): string | null {
  const match = /^#?([0-9a-fA-F]{6}(?:[0-9a-fA-F]{2})?)$/.exec(text.trim());
  return match === null ? null : "#" + match[1].toLowerCase();
}

export interface ColorFieldProps extends ViewProps {
  value: Accessor<string>;
  onChange: (hex: string) => void;
  label: string;
  testID?: string;
}

const COLOR_FIELD_OWN = ["value", "onChange", "label", "testID"] as const;

export function ColorField(props: ColorFieldProps): JSX.Element {
  const [own, rest] = split(props, COLOR_FIELD_OWN);
  const draft = linkedSignal(() => own.value());
  const parsed = () => parseHex(draft());
  const id = own.testID ?? "color";
  return (
    <View {...rest} class={classes("flex-col gap-2", rest.class)}>
      <Label>{own.label}</Label>
      <View class="flex-row items-center gap-2">
        <View testID={`${id}-swatch`} style={{ width: fieldHeight(), height: fieldHeight(), borderRadius: design.radius.control, borderWidth: design.border.hairline, borderColor: token("border"), backgroundColor: parsed() ?? (own.value() === "" ? undefined : own.value()) }} />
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
      {parsed() === null && draft().trim() !== "" ? <Text testID={`${id}-error`} class="text-sm text-destructive">{t("ui.color.invalid")}</Text> : null}
    </View>
  );
}
