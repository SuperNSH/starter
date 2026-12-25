import { cleanup, signal, View, type JSX } from "nsh";
import { t } from "nsh/i18n";
import * as appearance from "../../../store/appearance";
import type { CustomTheme } from "../../../store/appearance";
import { contrastRatio } from "../../../store/appearance";
import * as nav from "../../../store/nav";
import { themeId } from "../../../app/routes";
import { Button } from "../../../ui/Button";
import { Columns, Stack } from "../../../ui/Columns";
import { ColorField } from "../../../ui/ColorField";
import { Field, TextField } from "../../../ui/Field";
import { ErrorLine } from "../../../ui/Form";
import { confirmDestructive } from "../../../ui/Dialog";
import { SwitchRow } from "../../../ui/Controls";
import { GroupCard, GroupSection } from "../../../ui/GroupCard";
import { Badge, PageBody, PageScroll } from "../../../ui/Layout";
import { Caption } from "../../../ui/Text";
import * as design from "../../../ui/Design";
import { groupsOf, type GroupId as Group } from "./groups";

const MIN_TEXT_CONTRAST = 4.5;

const PAIRS: readonly (readonly [string, string])[] = [
  ["primary-foreground", "primary"],
  ["success-foreground", "success"],
  ["warning-foreground", "warning"],
  ["info-foreground", "info"],
];

function seedOf(id: string): CustomTheme {
  if (id === "new-dark") return appearance.draftTheme("dark");
  if (id === "new-light") return appearance.draftTheme("light");
  return appearance.customTheme(id) ?? appearance.draftTheme("light");
}

function nameErrorOf(theme: CustomTheme): string | null {
  const name = theme.name.trim();
  if (name === "") return t("settings_theme.name_required");
  const taken = appearance.themesFor(theme.mode).some((entry) => entry.name === name && entry.key !== theme.id);
  return taken ? t("settings_theme.name_taken") : null;
}

function contrastWarningOf(theme: CustomTheme): string | null {
  for (const [text, ground] of PAIRS) {
    const ratio = contrastRatio(theme.tokens[text] ?? "", theme.tokens[ground] ?? "");
    if (ratio !== null && ratio < MIN_TEXT_CONTRAST) return t("settings_theme.contrast", { pair: `${text} / ${ground}`, ratio: (ratio ?? 0).toFixed(2) });
  }
  return null;
}

function titleOf(group: Group): string {
  switch (group) {
    case "surfaces":
      return t("settings_theme.group_surfaces");
    case "accents":
      return t("settings_theme.group_accents");
    case "lines":
      return t("settings_theme.group_lines");
    case "charts":
      return t("settings_theme.group_charts");
    case "sidebar":
      return t("settings_theme.group_sidebar");
  }
}

function pairsOf(names: readonly string[], size: number): string[][] {
  const rows: string[][] = [];
  for (let at = 0; at < names.length; at += size) rows.push(names.slice(at, at + size));
  return rows;
}

function TokenGroup(props: { group: Group; tokens: readonly string[]; draft: () => CustomTheme; onToken: (name: string, hex: string) => void }): JSX.Element {
  const perRow = design.sized(design.settings.tokenColumns);
  return (
    <GroupSection title={titleOf(props.group)}>
      <GroupCard class="gap-3 py-3">
        {pairsOf(props.tokens, perRow).map((row) => (
          <View class="flex-row gap-3">
            {row.map((name) => (
              <ColorField
                class="flex-1 min-w-0"
                testID={`settings_theme-token-${name}`}
                label={name}
                value={() => props.draft().tokens[name] ?? ""}
                onChange={(hex) => props.onToken(name, hex)}
              />
            ))}
            {row.length < perRow ? <View class="flex-1" /> : null}
          </View>
        ))}
      </GroupCard>
    </GroupSection>
  );
}

export function ThemeEditorContent(props: { id: string; onClose: () => void }): JSX.Element {
  const seed = seedOf(props.id);
  const draft = signal<CustomTheme>(seed);
  const previewing = signal(false);
  const existing = !props.id.startsWith("new-") && appearance.customTheme(props.id) !== null;
  cleanup(() => appearance.previewCustom(null));

  const edit = (next: CustomTheme) => {
    draft.set(next);
    if (previewing()) appearance.previewCustom(next);
  };
  const setToken = (name: string, hex: string) => edit({ ...draft(), tokens: { ...draft().tokens, [name]: hex } });
  const leave = () => {
    appearance.previewCustom(null);
    props.onClose();
  };
  const save = () => {
    const current = draft();
    if (nameErrorOf(current) !== null) return;
    const saved = appearance.saveCustomTheme({ ...current, name: current.name.trim() });
    appearance.setThemeFor(saved.mode, saved.id);
    leave();
  };
  const remove = () => {
    confirmDestructive(t("settings_themes.delete_title"), t("settings_themes.delete_body"), t("settings_themes.delete_action"), (confirmed) => {
      if (!confirmed) return;
      appearance.deleteCustomTheme(props.id);
      leave();
    });
  };

  const groups = groupsOf(appearance.TOKEN_NAMES);
  const tokenGroup = (group: (typeof groups)[number]) => <TokenGroup group={group.id} tokens={group.tokens} draft={draft} onToken={setToken} />;

  return (
    <Columns>
      <Stack>
          <GroupCard class="gap-3 py-3">
            <Badge tone="info">{draft().mode === "dark" ? t("settings_theme.mode_dark") : t("settings_theme.mode_light")}</Badge>
            <Field label={t("settings_theme.name")}>
              <TextField testID="settings_theme-name" value={draft().name} onChange={(text) => edit({ ...draft(), name: text })} />
            </Field>
            <ErrorLine error={nameErrorOf(draft())} />
            <SwitchRow
              label={t("settings_theme.preview")}
              testID="settings_theme-preview"
              checked={previewing}
              onChange={(on) => {
                previewing.set(on);
                appearance.previewCustom(on ? draft() : null);
              }}
            />
            <If when={contrastWarningOf(draft()) !== null}>
              <Caption testID="settings_theme-contrast">{contrastWarningOf(draft()) ?? ""}</Caption>
            </If>
            <View class="flex-row flex-wrap gap-2">
              <Button variant="outline" testID="settings_theme-revert" name={t("settings_theme.revert")} onPress={() => edit(seed)}>
                {t("settings_theme.revert")}
              </Button>
              <Button variant="ghost" testID="settings_theme-cancel" name={t("settings_theme.cancel")} onPress={leave}>
                {t("settings_theme.cancel")}
              </Button>
              <Button testID="settings_theme-save" name={t("settings_theme.save")} disabled={nameErrorOf(draft()) !== null} onPress={save}>
                {t("settings_theme.save")}
              </Button>
              <If when={existing}>
                <Button variant="danger" testID="settings_theme-delete" name={t("settings_theme.delete")} onPress={remove}>
                  {t("settings_theme.delete")}
                </Button>
              </If>
            </View>
          </GroupCard>
        {groups.slice(0, 1).map(tokenGroup)}
      </Stack>
      <Stack>{groups.slice(1).map(tokenGroup)}</Stack>
    </Columns>
  );
}

export function ThemeScreen(): JSX.Element {
  const id = themeId(nav.current()) ?? "new-light";
  return (
    <PageScroll top={0} testID="settings_theme-scroll">
      <PageBody>
        <ThemeEditorContent id={id} onClose={() => nav.pop()} />
      </PageBody>
    </PageScroll>
  );
}
