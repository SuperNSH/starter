import { Image, Picker, platform, Scroll, Text, token, View, type JSX } from "nsh";
import { Menu } from "nsh/desktop";
import { t } from "nsh/i18n";
import * as appearance from "../../store/appearance";
import { DEFAULT_THEME, type Mode, type ThemeEntry } from "../../store/appearance";
import * as nav from "../../store/nav";
import { reportCaught } from "../../store/errors";
import { Button } from "../../ui/Button";
import { confirmDestructive } from "../../ui/Dialog";
import { GroupCard, GroupRow, GroupSection } from "../../ui/GroupCard";
import { PLUS, svgUri } from "../../ui/Icons";
import { PageBody, PageScroll } from "../../ui/Layout";
import { notify } from "../../ui/Toast";
import { PageIntro } from "../../ui/Text";
import { ThemeTileCard } from "../../ui/ThemeArt";
import * as design from "../../ui/Design";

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

function openEditor(id: string, onEdit?: (id: string) => void): void {
  if (onEdit) onEdit(id);
  else nav.push(`settings/theme/${id}`);
}

function duplicate(mode: Mode, from: string, onEdit?: (id: string) => void): void {
  const copy = appearance.saveCustomTheme(appearance.draftTheme(mode, from));
  openEditor(copy.id, onEdit);
}

function tileMenu(entry: ThemeEntry, mode: Mode, at: { x: number; y: number }, onEdit?: (id: string) => void): void {
  if (!platform.desktop || platform.os === "web") return;
  const items = entry.custom
    ? [
        { label: t("settings_themes.edit"), onSelect: () => openEditor(entry.key, onEdit) },
        { label: t("settings_themes.duplicate"), onSelect: () => duplicate(mode, entry.key, onEdit) },
        { type: "separator" as const },
        { label: t("settings_themes.delete"), onSelect: () => removeTheme(entry.key) },
      ]
    : [{ label: t("settings_themes.duplicate"), onSelect: () => duplicate(mode, entry.key, onEdit) }];
  void Menu.popup(items, at);
}

function TileGroupBlock(props: { caption: string; entries: readonly ThemeEntry[]; mode: Mode; onEdit?: (id: string) => void }): JSX.Element {
  return (
    <View class="flex-col gap-2">
      <Text class="px-1 font-medium" style={{ fontSize: design.settings.font.caption, color: token("muted-foreground") }}>
        {props.caption}
      </Text>
      <View class="flex-row gap-2">
        {props.entries.map((entry) => (
          <ThemeTileCard
            testID={`settings_themes-row-${entry.key}`}
            name={entry.name}
            active={appearance.themeFor(props.mode) === entry.key}
            custom={entry.custom}
            colors={appearance.previewColors(entry.key, props.mode)}
            editLabel={t("settings_themes.edit")}
            duplicateLabel={t("settings_themes.duplicate")}
            deleteLabel={t("settings_themes.delete")}
            editTestID={`settings_themes-edit-${entry.key}`}
            duplicateTestID={`settings_themes-duplicate-${entry.key}`}
            deleteTestID={`settings_themes-delete-${entry.key}`}
            onSelect={() => appearance.setThemeFor(props.mode, entry.key)}
            onEdit={() => openEditor(entry.key, props.onEdit)}
            onDuplicate={() => duplicate(props.mode, entry.key, props.onEdit)}
            onDelete={() => removeTheme(entry.key)}
            onHoverStart={() => appearance.previewTheme(entry.key)}
            onHoverEnd={() => appearance.previewTheme(null)}
            onContextMenu={(at) => tileMenu(entry, props.mode, at, props.onEdit)}
          />
        ))}
      </View>
    </View>
  );
}

function ModeSection(props: { mode: Mode; onEdit?: (id: string) => void }): JSX.Element {
  const dark = props.mode === "dark";
  const all = () => appearance.themesFor(props.mode);
  const defaults = () => all().filter((entry) => entry.key === DEFAULT_THEME);
  const custom = () => all().filter((entry) => entry.custom);
  const builtIn = () => all().filter((entry) => !entry.custom && entry.key !== DEFAULT_THEME);
  const activeMode = () => appearance.appearance() === props.mode;
  return (
    <GroupSection
      testID={dark ? "settings_themes-dark" : "settings_themes-light"}
      title={dark ? t("settings_themes.dark_mode") : t("settings_themes.light_mode")}
      suffix={activeMode() ? t("settings_themes.active") : undefined}
      trailing={
        <Button
          variant="outline"
          size="small"
          testID={dark ? "settings_themes-new-dark" : "settings_themes-new-light"}
          name={t("settings_themes.new")}
          onPress={() => openEditor(dark ? "new-dark" : "new-light", props.onEdit)}
        >
          <View class="flex-row items-center gap-2">
            <Image src={svgUri(PLUS)} style={{ width: design.settings.newIcon, height: design.settings.newIcon, tintColor: token("foreground") }} />
            <Text class="text-xs font-medium" style={{ color: token("foreground") }}>
              {t("settings_themes.new")}
            </Text>
          </View>
        </Button>
      }
    >
      <GroupCard class="px-0 py-3">
        <Scroll horizontal scrollbar={false}>
          <View class="flex-row items-stretch gap-3 px-3">
            <If when={defaults().length > 0}>
              <TileGroupBlock caption={t("settings_themes.default_group")} entries={defaults()} mode={props.mode} onEdit={props.onEdit} />
            </If>
            <If when={custom().length > 0}>
              <>
                <View class="my-6 w-px bg-border" />
                <TileGroupBlock caption={t("settings_themes.custom_group")} entries={custom()} mode={props.mode} onEdit={props.onEdit} />
              </>
            </If>
            <If when={builtIn().length > 0}>
              <>
                <View class="my-6 w-px bg-border" />
                <TileGroupBlock caption={t("settings_themes.built_in_group")} entries={builtIn()} mode={props.mode} onEdit={props.onEdit} />
              </>
            </If>
          </View>
        </Scroll>
      </GroupCard>
    </GroupSection>
  );
}

export function ThemesContent(props: { onEdit?: (id: string) => void }): JSX.Element {
  return (
    <View class="w-full flex-col gap-6">
      <ModeSection mode="light" onEdit={props.onEdit} />
      <ModeSection mode="dark" onEdit={props.onEdit} />
      <GroupSection>
        <GroupCard>
          <GroupRow
            first
            label={t("settings_themes.import_title")}
            description={t("settings_themes.import_desc")}
            control={
              <Button variant="outline" size="small" testID="settings_themes-import" name={t("settings_themes.import")} onPress={() => importThemes()}>
                {t("settings_themes.import")}
              </Button>
            }
          />
        </GroupCard>
      </GroupSection>
    </View>
  );
}

export function ThemesScreen(): JSX.Element {
  return (
    <PageScroll top={0} testID="settings_themes-scroll">
      <PageBody class="self-center" style={{ maxWidth: design.settings.pageWidth.themes }}>
        <PageIntro summary={t("settings_themes.summary")} />
        <ThemesContent />
      </PageBody>
    </PageScroll>
  );
}
