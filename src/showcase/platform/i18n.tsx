import { Text, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { appLocale, CHOICES, setAppLocale } from "../../store/locale";
import { ChoiceButton } from "../../ui/Button";
import { Divider } from "../../ui/Layout";
import { Hint, Panel } from "./widgets";

function Direction(props: { label: "platform.rtl.ltr" | "platform.rtl.rtl"; rtl: boolean }): JSX.Element {
  return (
    <View class="flex-col gap-1">
      <Text class="text-xs">{t(props.label)}</Text>
      <View class="flex-row gap-2" style={{ direction: props.rtl ? "rtl" : "ltr" }}>
        <Text class="rounded-md bg-muted px-3 py-1 text-sm">{t("platform.rtl.first")}</Text>
        <Text class="rounded-md bg-muted px-3 py-1 text-sm">{t("platform.rtl.second")}</Text>
        <Text class="rounded-md bg-muted px-3 py-1 text-sm">{t("platform.rtl.third")}</Text>
      </View>
    </View>
  );
}

export function LanguageCard(): JSX.Element {
  return (
    <Panel title="platform.i18n.title">
      <View class="flex-col gap-2">
        <Hint text="platform.i18n.hint" />
        <View class="flex-row gap-2">
          {CHOICES.map(([code, name]) => (
            <ChoiceButton name={name} selected={appLocale() === code} onPress={() => setAppLocale(code)}>
              {name}
            </ChoiceButton>
          ))}
        </View>
        <Text testID="platform-locale-code" class="text-sm tabular-nums">
          {`${t("platform.i18n.current")}: ${appLocale() === "" ? "en" : appLocale()}`}
        </Text>
        <Divider />
        <Direction label="platform.rtl.ltr" rtl={false} />
        <Direction label="platform.rtl.rtl" rtl={true} />
      </View>
    </Panel>
  );
}
