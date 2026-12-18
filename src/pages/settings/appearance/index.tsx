import { View } from "nsh";
import { t } from "nsh/i18n";
import * as appearance from "../../../store/appearance";
import { GroupCard, GroupSection } from "../../../ui/GroupCard";
import { Muted } from "../../../ui/Text";
import { PaletteRow, ModeThemeRow, ManageThemesRow } from "./pickers";
import { SchemeRow, StyleRow, TintRow, PaneRow, SidebarRow, AnimationRow } from "./rows";

export function AppearanceCard() {
  return (
    <GroupSection title={t("settings.appearance.title")} footnote={t("settings_appearance.theme_note")}>
      <GroupCard testID="settings-appearance" class="gap-3 py-3">
        <Muted>{appearance.appearance() === "dark" ? t("settings.appearance.dark") : t("settings.appearance.light")}</Muted>
        <SchemeRow />
        <PaletteRow />
        <ModeThemeRow mode="light" />
        <ModeThemeRow mode="dark" />
        <ManageThemesRow />
        <StyleRow />
        <TintRow />
        <PaneRow />
        <SidebarRow />
        <AnimationRow />
      </GroupCard>
    </GroupSection>
  );
}
