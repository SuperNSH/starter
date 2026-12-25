import { safeAreaInsets, token, View } from "nsh";
import type { JSX } from "nsh";
import { t, type TranslationKey } from "nsh/i18n";
import { Stage } from "../../ui/Layout";
import { Body, Muted } from "../../ui/Text";
import { withAlpha } from "../../ui/Tokens";
import { Panel } from "./widgets";

function EdgeBand(props: { label: TranslationKey; edge: () => number }): JSX.Element {
  return (
    <View class="flex-row items-center gap-3">
      <Muted class="w-24">{t(props.label)}</Muted>
      <View class="flex-1 rounded-(--radius-chip)" style={{ height: Math.max(props.edge(), 2), backgroundColor: withAlpha(token("primary"), 0.35) }} />
      <Body class="w-16 tabular-nums text-right">{`${Math.round(props.edge())} pt`}</Body>
    </View>
  );
}

export function SafeAreaCard(): JSX.Element {
  const insets = safeAreaInsets();
  return (
    <Panel title="platform.safe_area.title">
      <View class="flex-col gap-2">
        <EdgeBand label="platform.safe_area.top" edge={() => insets().top} />
        <EdgeBand label="platform.safe_area.bottom" edge={() => insets().bottom} />
        <EdgeBand label="platform.safe_area.left" edge={() => insets().left} />
        <EdgeBand label="platform.safe_area.right" edge={() => insets().right} />
        <Stage class="p-2">
          <Body class="text-center">{t("platform.safe_area.demo")}</Body>
        </Stage>
      </View>
    </Panel>
  );
}
