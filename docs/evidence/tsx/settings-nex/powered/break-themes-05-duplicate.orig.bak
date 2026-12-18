import { Picker, View } from "nsh";
import { t } from "nsh/i18n";
import * as appearance from "../../store/appearance";
import type { Mode, ThemeEntry } from "../../store/appearance";
import * as nav from "../../store/nav";
import { reportCaught } from "../../store/errors";
import { Button } from "../../ui/Button";
import { confirmDestructive } from "../../ui/Dialog";
import { Badge, Card, PageBody, PageScroll } from "../../ui/Layout";
import { notify } from "../../ui/Toast";
import { Muted, PageIntro, SectionTitle } from "../../ui/Text";
import { Swatches } from "../../ui/Swatches";

const IMPORT_MAX_BYTES = 1000000;

async function importThemes(): Promise<void> {
  try {
    const picked = await Picker.pickFiles({ multiple: false, maxSize: IMPORT_MAX_BYTES });
    const first = picked[0];
    if (first === undefined || first.file === null) return;
    const result = appearance.importTheme(first.name, await first.file.text());
    if (result.ok) notify(t("settings_themes.imported", { count: result.added.length }));
    else notify(t("settings_themes.import_failed", { message: result.error.message }));
  } catch (error) {
    reportCaught(error);
  }
}

function removeTheme(id: string): void {
  confirmDestructive(t("settings_themes.delete_title"), t("settings_themes.delete_body"), t("settings_themes.delete_action"), (confirmed) => {
    if (confirmed) appearance.deleteCustomTheme(id);
  });
}

function duplicate(mode: Mode, from: string): void {
  const copy = appearance.saveCustomTheme(appearance.draftTheme(mode, from));
  nav.push(`settings/theme/${copy.id}`);
}

function ThemeRow(props: { entry: ThemeEntry; mode: Mode }) {
  return (
    <View
      testID={`settings_themes-row-${props.entry.key}`}
      class="flex-row flex-wrap items-center gap-2"
      onMouseEnter={() => appearance.previewTheme(props.entry.key)}
      onMouseLeave={() => appearance.previewTheme(null)}
    >
      <Swatches colours={props.entry.swatch} />
      <Button variant="ghost" name={props.entry.name} onPress={() => appearance.setThemeFor(props.mode, props.entry.key)}>
        {props.entry.name}
      </Button>
      <If when={appearance.themeFor(props.mode) === props.entry.key}>
        <Badge tone="primary">{t("settings_themes.active")}</Badge>
      </If>
      <If when={!props.entry.custom}>
        <Muted>{t("settings_themes.built_in")}</Muted>
      </If>
      <If when={props.entry.custom}>
        <Button size="small" variant="outline" testID={`settings_themes-edit-${props.entry.key}`} name={t("settings_themes.edit")} onPress={() => nav.push(`settings/theme/${props.entry.key}`)}>
          {t("settings_themes.edit")}
        </Button>
      </If>
      <Button size="small" variant="outline" testID={`settings_themes-duplicate-${props.entry.key}`} name={t("settings_themes.duplicate")} onPress={() => duplicate(props.mode, props.entry.key)}>
        {t("settings_themes.duplicate")}
      </Button>
      <If when={props.entry.custom}>
        <Button size="small" variant="danger" testID={`settings_themes-delete-${props.entry.key}`} name={t("settings_themes.delete")} onPress={() => removeTheme(props.entry.key)}>
          {t("settings_themes.delete")}
        </Button>
      </If>
    </View>
  );
}

function ModeSection(props: { mode: Mode }) {
  const dark = props.mode === "dark";
  return (
    <Card testID={dark ? "settings_themes-dark" : "settings_themes-light"}>
      <SectionTitle>{dark ? t("settings_themes.dark_mode") : t("settings_themes.light_mode")}</SectionTitle>
      <View class="flex-row">
        <Button variant="outline" testID={dark ? "settings_themes-new-dark" : "settings_themes-new-light"} name={t("settings_themes.new")} onPress={() => nav.push(dark ? "settings/theme/new-dark" : "settings/theme/new-light")}>
          {t("settings_themes.new")}
        </Button>
      </View>
      {appearance.themesFor(props.mode).map((entry) => (
        <ThemeRow entry={entry} mode={props.mode} />
      ))}
    </Card>
  );
}

export function ThemesScreen() {
  return (
    <PageScroll top={0} testID="settings_themes-scroll">
      <PageBody>
        <PageIntro heading={t("settings_themes.title")} summary={t("settings_themes.summary")} />
        <View class="flex-row">
          <Button variant="outline" testID="settings_themes-import" name={t("settings_themes.import")} onPress={() => importThemes()}>
            {t("settings_themes.import")}
          </Button>
        </View>
        <ModeSection mode="light" />
        <ModeSection mode="dark" />
      </PageBody>
    </PageScroll>
  );
}
