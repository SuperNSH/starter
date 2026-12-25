import { View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { appLocale, CHOICES, setAppLocale } from "../../store/locale";
import { Badge, Divider } from "../../ui/Layout";
import { Segmented } from "../../ui/Segmented";
import { Body, Caption } from "../../ui/Text";
import { Panel } from "./widgets";

function Direction(props: { label: "platform.rtl.ltr" | "platform.rtl.rtl"; rtl: boolean }): JSX.Element {
  return (
    <View class="flex-1 flex-col gap-1">
      <Caption>{t(props.label)}</Caption>
      <View class="flex-row gap-2" style={{ direction: props.rtl ? "rtl" : "ltr" }}>
        <Badge>{t("platform.rtl.first")}</Badge>
        <Badge>{t("platform.rtl.second")}</Badge>
        <Badge>{t("platform.rtl.third")}</Badge>
      </View>
    </View>
  );
}

export function LanguageCard(): JSX.Element {
  const shown = () => appLocale() || "en";
  return (
    <Panel title="platform.i18n.title">
      <View class="flex-col gap-2">
        <View class="flex-row flex-wrap items-center gap-3">
          <Segmented
            testID="platform-language"
            accessibilityLabel={t("platform.i18n.title")}
            options={CHOICES.map(([value, label]) => ({ value, label }))}
            selected={shown}
            onSelect={setAppLocale}
          />
          <Body testID="platform-locale-code" class="tabular-nums">
            {`${t("platform.i18n.current")}: ${shown()}`}
          </Body>
        </View>
        <Divider />
        <View class="flex-row flex-wrap gap-4">
          <Direction label="platform.rtl.ltr" rtl={false} />
          <Direction label="platform.rtl.rtl" rtl={true} />
        </View>
      </View>
    </Panel>
  );
}
