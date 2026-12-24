import { Text, token, View, type JSX } from "nsh";
import { t } from "nsh/i18n";
import * as appearance from "../../../store/appearance";
import { GroupCard, GroupSection } from "../../../ui/GroupCard";
import { ManageThemesRow, ModeThemeRow, PaletteRow } from "./pickers";
import { AnimationRow, PaneRow, SchemeRow, SidebarRow, StyleRow, TintRow } from "./rows";

function schemeLine(): string {
  return appearance.appearance() === "dark" ? t("settings.appearance.dark") : t("settings.appearance.light");
}

export function AppearanceCard(props: { untitled?: boolean; onOpenThemes?: () => void }): JSX.Element {
  return (
    <View class="w-full flex-col gap-6">
      <GroupSection
        title={props.untitled ? undefined : t("settings.appearance.title")}
        suffix={schemeLine()}
        footnote={t("settings_appearance.theme_note")}
      >
        <GroupCard testID="settings-appearance" class="py-0">
          <View class="flex-col gap-4 py-4">
            <SchemeRow />
            <StyleRow />
          </View>
          <TintRow />
          <PaletteRow />
          <ModeThemeRow mode="light" />
          <ModeThemeRow mode="dark" />
          <ManageThemesRow onOpen={props.onOpenThemes} />
        </GroupCard>
        <If when={props.untitled}>
          {() => (
            <Text class="px-1 text-xs" style={{ color: token("muted-foreground") }}>
              {schemeLine()}
            </Text>
          )}
        </If>
      </GroupSection>

      <GroupSection title={t("settings_appearance.workspace")}>
        <GroupCard class="py-0">
          <PaneRow />
          <SidebarRow />
        </GroupCard>
      </GroupSection>

      <GroupSection title={t("settings_appearance.motion")}>
        <GroupCard class="py-0">
          <AnimationRow />
        </GroupCard>
      </GroupSection>
    </View>
  );
}
