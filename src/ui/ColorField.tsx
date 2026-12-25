import { linkedSignal, signal, split, token, View } from "nsh";
import type { Accessor, JSX, ViewProps } from "nsh";
import { Button as BaseButton } from "nsh/base";
import { t } from "nsh/i18n";
import { ColorPickerOf } from "./Color";
import { Field, fieldHeight, TextField } from "./Field";
import { ErrorLine } from "./Form";
import { nativeFor } from "./Mix";
import { PopoverOf } from "./Popups";
import { focusRing, hoverDim, pressDim } from "./State";
import * as design from "./Design";

const OPAQUE = "ff";

export function parseHex(text: string): string | null {
  const match = /^#?([0-9a-fA-F]{6})([0-9a-fA-F]{2})?$/.exec(text.trim());
  if (match === null) return null;
  const [, color, alpha = OPAQUE] = match;
  return ("#" + color + (alpha.toLowerCase() === OPAQUE ? "" : alpha)).toLowerCase();
}

interface SwatchProps {
  id: string;
  label: string;
  value: Accessor<string>;
  onPick: (color: string) => void;
}

function SystemSwatch(props: SwatchProps): JSX.Element {
  return (
    <View testID={`${props.id}-swatch`} role="group" accessibilityLabel={props.label} class="justify-center" style={{ minWidth: fieldHeight(), height: fieldHeight() }}>
      <ColorPickerOf testID={`${props.id}-picker`} value={() => props.value()} onChange={props.onPick} />
    </View>
  );
}

function DrawnSwatch(props: SwatchProps & { shown: Accessor<string | undefined> }): JSX.Element {
  const open = signal(false);
  return (
    <PopoverOf
      align="start"
      onOpenChange={(next) => open.set(next)}
      trigger={
        <BaseButton
          testID={`${props.id}-swatch`}
          accessibilityLabel={`${props.label}, ${t("ui.color.picker")}`}
          accessibilityState={{ expanded: open() }}
          style={{ width: fieldHeight(), height: fieldHeight(), borderRadius: design.radius.control, borderWidth: design.border.hairline, borderColor: token("border"), backgroundColor: props.shown() }}
          hoverStyle={hoverDim()}
          activeStyle={pressDim()}
          focusVisibleStyle={focusRing()}
        />
      }
    >
      <View class="p-3" style={{ width: design.layout.selectMinWidth }}>
        <ColorPickerOf testID={`${props.id}-picker`} value={() => props.value()} onChange={props.onPick} />
      </View>
    </PopoverOf>
  );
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
  const draft = linkedSignal(() => parseHex(own.value()) ?? own.value());
  const parsed = () => parseHex(draft());
  const id = own.testID ?? "color";
  const shown = () => parsed() ?? (own.value() === "" ? undefined : own.value());
  const pick = (color: string) => {
    const hex = parseHex(color);
    if (hex !== null) own.onChange(hex);
  };
  return (
    <Field {...rest} label={own.label}>
      <View class="flex-row items-center gap-2">
        <If when={nativeFor("color")} else={<DrawnSwatch id={id} label={own.label} shown={shown} value={() => own.value()} onPick={pick} />}>
          {() => <SystemSwatch id={id} label={own.label} value={() => own.value()} onPick={pick} />}
        </If>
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
      <ErrorLine testID={`${id}-error`} error={parsed() === null && draft().trim() !== "" ? t("ui.color.invalid") : null} />
    </Field>
  );
}
