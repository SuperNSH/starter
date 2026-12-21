import { View } from "nsh";
import { t } from "nsh/i18n";
import * as appearance from "../../../store/appearance";
import * as nav from "../../../store/nav";
import { Button } from "../../../ui/Button";
import { choice, SelectField } from "../../../ui/Select";
import { Muted } from "../../../ui/Text";

export function PaletteRow() {
  return (
    <View testID="settings-palette" class="flex-col gap-1">
      <Muted>{t("settings.appearance.palette")}</Muted>
      <SelectField
        name={t("settings.appearance.palette")}
        placeholder={t("settings_appearance.palette_default")}
        items={appearance.PALETTES.map((p) => choice(p.key, p.name))}
        value={() => appearance.palette()}
        onChange={(next) => {
          if (next !== null) appearance.setPalette(next);
        }}
      />
    </View>
  );
}

export function ModeThemeRow(props: { mode: appearance.Mode }) {
  const dark = props.mode === "dark";
  return (
    <View testID={dark ? "settings-dark-theme" : "settings-light-theme"} class="flex-col gap-1">
      <Muted>{dark ? t("settings_appearance.dark_theme") : t("settings_appearance.light_theme")}</Muted>
      <SelectField
        name={dark ? t("settings_appearance.dark_theme") : t("settings_appearance.light_theme")}
        items={appearance.themesFor(props.mode).map((e) => choice(e.key, e.name))}
        value={() => appearance.themeFor(props.mode)}
        onChange={(next) => {
          if (next !== null) appearance.setThemeFor(props.mode, next);
        }}
      />
    </View>
  );
}

export function ManageThemesRow() {
  return (
    <View class="flex-row">
      <Button variant="outline" testID="settings-themes-open" name={t("settings_appearance.manage_themes")} onPress={() => nav.push("settings/themes")}>
        {t("settings_appearance.manage_themes")}
      </Button>
    </View>
  );
}
