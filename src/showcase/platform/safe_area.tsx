import { safeAreaInsets, token, View } from "nsh";
import type { JSX } from "nsh";
import { t, type TranslationKey } from "nsh/i18n";
import { Fact, Facts } from "../../ui/Columns";
import { Stage } from "../../ui/Layout";
import { Body } from "../../ui/Text";
import { withAlpha } from "../../ui/Tokens";
import { Panel } from "./widgets";

function EdgeBand(props: { label: TranslationKey; edge: () => number }): JSX.Element {
  return (
    <View class="min-w-0 flex-col gap-2">
      <Fact label={t(props.label)} value={`${Math.round(props.edge())} pt`} />
      <View class="w-full rounded-(--radius-chip)" style={{ height: Math.max(props.edge(), 2), backgroundColor: withAlpha(token("primary"), 0.35) }} />
    </View>
  );
}

export function SafeAreaCard(): JSX.Element {
  const insets = safeAreaInsets();
  return (
    <Panel title="platform.safe_area.title">
      <Facts min={72}>
        <EdgeBand label="platform.safe_area.top" edge={() => insets().top} />
        <EdgeBand label="platform.safe_area.bottom" edge={() => insets().bottom} />
        <EdgeBand label="platform.safe_area.left" edge={() => insets().left} />
        <EdgeBand label="platform.safe_area.right" edge={() => insets().right} />
      </Facts>
      <Stage class="p-2">
        <Body class="text-center">{t("platform.safe_area.demo")}</Body>
      </Stage>
    </Panel>
  );
}
