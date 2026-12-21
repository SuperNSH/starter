import { safeAreaInsets, token, View, Text } from "nsh";
import type { JSX } from "nsh";
import { t, type TranslationKey } from "nsh/i18n";
import { Muted } from "../../ui/Text";
import { withAlpha } from "../../ui/Tokens";
import { Hint, Panel } from "./widgets";

function EdgeBand(props: { label: TranslationKey; edge: () => number }): JSX.Element {
  return (
    <View class="flex-row items-center gap-3">
      <Muted class="w-24 text-sm">{t(props.label)}</Muted>
      <View class="flex-1 rounded-md" style={{ height: Math.max(props.edge(), 2), backgroundColor: withAlpha(token("primary"), 0.35) }} />
      <Text class="w-14 text-sm tabular-nums text-right">{`${Math.round(props.edge())} pt`}</Text>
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
        <View class="rounded-md border border-border p-2">
          <Text class="text-sm text-center">{t("platform.safe_area.demo")}</Text>
        </View>
        <Hint text="platform.safe_area.hint" />
      </View>
    </Panel>
  );
}
