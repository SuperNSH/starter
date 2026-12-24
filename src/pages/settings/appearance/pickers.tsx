import { platform, View, type JSX } from "nsh";
import { t } from "nsh/i18n";
import * as appearance from "../../../store/appearance";
import * as nav from "../../../store/nav";
import { DisclosureRow, GroupRow } from "../../../ui/GroupCard";
import { choice, SelectField } from "../../../ui/Select";
import * as design from "../../../ui/Design";

export function PaletteRow(): JSX.Element {
  return (
    <GroupRow
      testID="settings-palette"
      label={t("settings.appearance.palette")}
      control={
        <View style={{ width: design.sized(design.settings.selectWidth) }}>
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
      }
    />
  );
}

export function ModeThemeRow(props: { mode: appearance.Mode }): JSX.Element {
  const dark = props.mode === "dark";
  return (
    <GroupRow
      testID={dark ? "settings-dark-theme" : "settings-light-theme"}
      label={dark ? t("settings_appearance.dark_theme") : t("settings_appearance.light_theme")}
      control={
        <View style={{ width: design.sized(design.settings.selectWidth) }}>
          <SelectField
            name={dark ? t("settings_appearance.dark_theme") : t("settings_appearance.light_theme")}
            items={appearance.themesFor(props.mode).map((e) => choice(e.key, e.name))}
            value={() => appearance.themeFor(props.mode)}
            onChange={(next) => {
              if (next !== null) appearance.setThemeFor(props.mode, next);
            }}
          />
        </View>
      }
    />
  );
}

export function ManageThemesRow(props: { onOpen?: () => void }): JSX.Element {
  return (
    <DisclosureRow
      testID="settings-themes-open"
      label={t("settings_appearance.manage_themes")}
      onPress={() => (props.onOpen ? props.onOpen() : nav.push("settings/themes"))}
    />
  );
}
