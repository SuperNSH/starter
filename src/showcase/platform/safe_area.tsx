import { safeAreaInsets, token, View, Text } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { withAlpha } from "../../ui/Tokens";
import { Hint, Panel } from "./widgets";

function EdgeBand(props: { edge: () => number; color: string }): JSX.Element {
  return (
    <View class="flex-row items-center gap-3">
      <View class="flex-1 rounded-md" style={{ height: Math.max(props.edge(), 2), backgroundColor: withAlpha(props.color, 0.35) }} />
      <Text class="w-14 text-sm tabular-nums text-right">{`${Math.round(props.edge())} pt`}</Text>
    </View>
  );
}

export function SafeAreaCard(): JSX.Element {
  const insets = safeAreaInsets();
  return (
    <Panel title="platform.safe_area.title">
      <View class="flex-col gap-2">
        <EdgeBand edge={() => insets().top} color={token("accent")} />
        <EdgeBand edge={() => insets().bottom} color={token("accent")} />
        <EdgeBand edge={() => insets().left} color={token("primary")} />
        <EdgeBand edge={() => insets().right} color={token("primary")} />
        <View class="rounded-md border border-dashed border-border p-2">
          <Text class="text-sm text-center">{t("platform.safe_area.demo")}</Text>
        </View>
        <Hint text="platform.safe_area.hint" />
      </View>
    </Panel>
  );
}
