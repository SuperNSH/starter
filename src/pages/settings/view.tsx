import { Scroll, Text, View, cleanup, effect, platform, signal, token, untracked, type JSX } from "nsh";
import { t } from "nsh/i18n";
import * as config from "../../store/config";
import * as locale from "../../store/locale";
import * as nav from "../../store/nav";
import { themeId } from "../../app/routes";
import { SettingsContained, onSettingsBack, settingsTarget } from "../../store/shell";
import { AppIcon, type AppIconTone } from "../../ui/AppIcon";
import { Button } from "../../ui/Button";
import { Columns, Stack } from "../../ui/Columns";
import { Segmented } from "../../ui/Segmented";
import { SearchField, TextField } from "../../ui/Field";
import { useGlass, webGlass } from "../../ui/Glass";
import { GroupCard, GroupRow, GroupSection } from "../../ui/GroupCard";
import { DOWNLOAD, GEAR, GLOBE, PALETTE, SHIELD } from "../../ui/Icons";
import { PageBody, PageScroll, PageTopRoom, pageBottom, wideLayout } from "../../ui/Layout";
import { NavPill } from "../../ui/NavPill";
import { edgeMask } from "../../ui/ScrollEdge";
import { Caption, HeaderTitle } from "../../ui/Text";
import * as design from "../../ui/Design";
import { hoverWash, rowSelectedWash } from "../../ui/State";
import { glassHover, glassSelected } from "../../ui/Tokens";
import { AccountCard } from "./account";
import { AppearanceCard } from "./appearance";
import { TelemetryCard } from "./telemetry";
import { ThemeEditorContent } from "./theme/view";
import { ThemesContent } from "./themes";
import { UpdatesCard } from "./updates";

type CategoryId = "general" | "appearance" | "themes" | "language" | "privacy" | "updates";

interface CategoryDef {
  id: CategoryId;
  label: () => string;
  tone: AppIconTone;
  svg: string;
  keywords: string;
}

const CATEGORIES: readonly CategoryDef[] = [
  { id: "general", label: () => t("settings.account.title"), tone: "general", svg: GEAR, keywords: "account general profile name save sign in out" },
  { id: "appearance", label: () => t("settings.appearance.title"), tone: "appearance", svg: PALETTE, keywords: "appearance scheme dark light glass classic tint pane sidebar animation palette" },
  { id: "themes", label: () => t("settings_themes.title"), tone: "themes", svg: PALETTE, keywords: "theme themes palette color preset import custom gruvbox catppuccin" },
  { id: "language", label: () => t("settings.language.title"), tone: "language", svg: GLOBE, keywords: "language locale english chinese 中文" },
  { id: "privacy", label: () => t("settings.telemetry.title"), tone: "privacy", svg: SHIELD, keywords: "privacy telemetry off local remote" },
  { id: "updates", label: () => t("settings.updates.title"), tone: "updates", svg: DOWNLOAD, keywords: "update updates version check download install restart" },
];

const GROUPS: readonly (readonly CategoryId[])[] = [
  ["general", "language"],
  ["appearance", "themes"],
  ["privacy", "updates"],
];

function categoryById(id: CategoryId): CategoryDef {
  return CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[0];
}

function SidebarRow(props: { category: CategoryDef; selected: boolean; onPress: () => void }): JSX.Element {
  const glass = useGlass();
  const selectedLook = () => (glass() ? { backgroundColor: glassSelected() } : rowSelectedWash());
  const hoverLook = () => (glass() ? { backgroundColor: glassHover() } : hoverWash());
  return (
    <Button
      variant="ghost"
      name={props.category.label()}
      selected={props.selected}
      testID={`settings-nav-${props.category.id}`}
      onPress={props.onPress}
      class="w-full flex-row items-center gap-2"
      style={{
        height: design.height.strip,
        minHeight: design.height.strip,
        paddingHorizontal: design.space.sm,
        justifyContent: "flex-start",
        borderRadius: design.radius.control,
      }}
      selectedStyle={selectedLook()}
      hoverStyle={props.selected ? selectedLook() : hoverLook()}
      focusVisibleStyle={{ outlineWidth: design.focus.width, outlineOffset: design.focus.inset, outlineColor: token("ring") }}
    >
      <View class="flex-1 flex-row items-center gap-2">
        <AppIcon tone={props.category.tone} svg={props.category.svg} size={design.icon.large} />
        <Text
          class="flex-1"
          style={{
            fontSize: design.font.body,
            color: token("foreground"),
            fontWeight: design.weight.medium,
            numberOfLines: 1,
          }}
        >
          {props.category.label()}
        </Text>
      </View>
    </Button>
  );
}

function SettingsSidebar(props: {
  query: string;
  onQuery: (value: string) => void;
  active: CategoryId;
  onPick: (cat: CategoryDef) => void;
  inWindow: boolean;
  top: number;
}): JSX.Element {
  const glass = useGlass();
  const matches = () => {
    const q = props.query.trim().toLowerCase();
    if (!q) return null;
    return CATEGORIES.filter((c) => `${c.label()} ${c.keywords}`.toLowerCase().includes(q));
  };
  return (
    <View
      testID="settings-sidebar"
      class="flex-col gap-3 px-3"
      style={{
        width: design.settings.sidebar,
        paddingTop: props.top + (props.inWindow && platform.os === "macos" ? design.height.titleBar : design.space.md),
        paddingBottom: props.inWindow ? design.space.md : pageBottom(design.space.md),
        borderRightWidth: design.border.hairline,
        borderColor: token("border"),
        backgroundColor: !props.inWindow || glass() ? "transparent" : token("sidebar"),
      }}
      desktop={props.inWindow ? { windowDrag: true } : undefined}
    >
      <SearchField
        testID="settings-search"
        value={props.query}
        onChange={props.onQuery}
        placeholder={t("settings.search.placeholder")}
      />
      <Scroll class="flex-1">
        <If
          when={matches()}
          else={
            <View class="flex-col gap-3">
              {GROUPS.map((group) => (
                <View class="flex-col gap-1">
                  {group.map((id) => {
                    const cat = categoryById(id);
                    return <SidebarRow category={cat} selected={props.active === cat.id} onPress={() => props.onPick(cat)} />;
                  })}
                </View>
              ))}
            </View>
          }
        >
          {(list) => (
            <If
              when={list().length > 0}
              else={
                <Caption testID="settings-search-empty" class="px-2 py-2">
                  {t("settings.search.empty")}
                </Caption>
              }
            >
              {() => (
                <View class="flex-col gap-1">
                  {list().map((cat) => (
                    <SidebarRow category={cat} selected={props.active === cat.id} onPress={() => props.onPick(cat)} />
                  ))}
                </View>
              )}
            </If>
          )}
        </If>
      </Scroll>
    </View>
  );
}

function DesktopDetail(props: {
  active: CategoryId;
  untitled: boolean;
  editingTheme: string | null;
  onOpenThemes: () => void;
  onEditTheme: (id: string) => void;
  onCloseTheme: () => void;
}): JSX.Element {
  return (
    <If
      when={props.editingTheme !== null}
      else={
        <>
          <If when={props.active === "general"}>
            <>
              <AccountCard untitled={props.untitled} />
              <NameCard />
            </>
          </If>
          <If when={props.active === "language"}>
            <LanguageCard untitled={props.untitled} />
          </If>
          <If when={props.active === "appearance"}>
            <AppearanceCard untitled={props.untitled} onOpenThemes={props.onOpenThemes} />
          </If>
          <If when={props.active === "themes"}>
            <ThemesContent onEdit={props.onEditTheme} />
          </If>
          <If when={props.active === "privacy"}>
            <TelemetryCard untitled={props.untitled} />
          </If>
          <If when={props.active === "updates"}>
            <UpdatesCard untitled={props.untitled} />
          </If>
        </>
      }
    >
      {() => <ThemeEditorContent id={props.editingTheme ?? "new-light"} onClose={props.onCloseTheme} />}
    </If>
  );
}

export function SettingsPage(): JSX.Element {
  const contained = SettingsContained();
  const glass = useGlass();
  const inWindow = () => contained;
  const onGlassPanel = () => contained && webGlass() && glass();
  const fades = () => contained && platform.os === "web";
  const columns = () => platform.desktop && (inWindow() || wideLayout());
  const query = signal("");
  const active = signal<CategoryId>("appearance");
  const editingTheme = signal<string | null>(null);
  const history = signal<CategoryId[]>([]);
  const forward = signal<CategoryId[]>([]);

  const goTo = (id: CategoryId) => {
    editingTheme.set(null);
    if (id === active()) return;
    history.update((h) => [...h, active()]);
    forward.set([]);
    active.set(id);
  };
  const back = (): boolean => {
    if (editingTheme() !== null) {
      editingTheme.set(null);
      return true;
    }
    const h = history();
    if (h.length === 0) return false;
    forward.update((f) => [active(), ...f]);
    active.set(h[h.length - 1]);
    history.set(h.slice(0, -1));
    return true;
  };
  const fwd = () => {
    const f = forward();
    if (f.length === 0) return;
    editingTheme.set(null);
    history.update((h) => [...h, active()]);
    active.set(f[0]);
    forward.set(f.slice(1));
  };
  const pick = (cat: CategoryDef) => {
    goTo(cat.id);
  };
  const editTheme = (id: string) => {
    if (inWindow()) editingTheme.set(id);
    else nav.push(`settings/theme/${id}`);
  };
  if (contained) {
    cleanup(onSettingsBack(back));
    effect(() => {
      const target = settingsTarget();
      const theme = themeId(target);
      if (theme === null && target !== "settings/themes") return;
      untracked(() => {
        goTo("themes");
        editingTheme.set(theme);
      });
    });
  }
  const headerRoom = PageTopRoom();
  const headerSpace = () => (platform.desktop && inWindow() ? 0 : headerRoom());
  const detailTitle = () => (editingTheme() !== null ? t("settings_theme.title") : categoryById(active()).label());

  return (
    <View class="flex-1 flex-row">
      <If when={columns()}>
        {() => (
          <SettingsSidebar
            query={query()}
            onQuery={(v) => query.set(v)}
            active={active()}
            onPick={pick}
            inWindow={inWindow()}
            top={headerSpace()}
          />
        )}
      </If>
      <View testID="settings-detail" class="flex-1 flex-col" style={{ backgroundColor: onGlassPanel() ? "transparent" : token("background") }}>
        <If when={platform.desktop && inWindow()}>
          {() => (
            <View class="flex-row items-center gap-3 px-6" style={{ height: design.height.titleBar }} desktop={{ windowDrag: true }}>
              <NavPill canBack={editingTheme() !== null || history().length > 0} canForward={forward().length > 0} onBack={back} onForward={fwd} />
              <HeaderTitle role="header" class="flex-1">
                {detailTitle()}
              </HeaderTitle>
            </View>
          )}
        </If>
        <PageTopRoom.Provider value={headerSpace}>
          <View testID="settings-fade" class="flex-1" style={{ maskImage: fades() ? edgeMask("bottom", design.settings.fade, 1, 0, 1) : undefined }}>
            <PageScroll top={0} testID="settings-scroll" class="flex-1">
              <PageBody style={columns() ? { maxWidth: design.layout.textMax } : undefined}>
                <If
                  when={columns()}
                  else={
                    <Columns>
                      <Stack testID="settings-left">
                        <AccountCard />
                        <NameCard />
                        <LanguageCard />
                        <TelemetryCard />
                        <UpdatesCard />
                      </Stack>
                      <Stack testID="settings-right">
                        <AppearanceCard />
                      </Stack>
                    </Columns>
                  }
                >
                  {() => (
                    <DesktopDetail
                      active={active()}
                      untitled={platform.desktop && inWindow()}
                      editingTheme={editingTheme()}
                      onOpenThemes={() => (inWindow() ? goTo("themes") : nav.push("settings/themes"))}
                      onEditTheme={editTheme}
                      onCloseTheme={() => editingTheme.set(null)}
                    />
                  )}
                </If>
              </PageBody>
            </PageScroll>
          </View>
        </PageTopRoom.Provider>
      </View>
    </View>
  );
}

function NameCard(): JSX.Element {
  const name = signal(config.peek().displayName);
  const saved = signal(false);
  const save = () => {
    const trimmed = name().trim();
    config.update((current) => ({ ...current, displayName: trimmed }));
    saved.set(true);
  };
  return (
    <GroupSection title={t("settings.name.title")}>
      <GroupCard class="py-3">
        <View class="flex-row flex-wrap items-center gap-3">
          <View class="flex-1" style={{ minWidth: design.layout.selectMinWidth, maxWidth: design.layout.fieldMax }}>
            <TextField
              testID="settings-name"
              accessibilityLabel={t("settings.name.title")}
              value={name()}
              onChange={(text) => {
                name.set(text);
                saved.set(false);
              }}
            />
          </View>
          <View testID="settings-save">
            <Button name={t("settings.name.save")} onPress={save}>
              {t("settings.name.save")}
            </Button>
          </View>
          <If when={saved()}>
            <Caption>{t("settings.name.saved")}</Caption>
          </If>
        </View>
      </GroupCard>
    </GroupSection>
  );
}

function LanguageCard(props: { untitled?: boolean }): JSX.Element {
  return (
    <GroupSection title={props.untitled ? undefined : t("settings.language.title")}>
      <GroupCard>
        <GroupRow
          first
          label={t("settings.language.title")}
          control={
            <Segmented
              testID="settings-language"
              accessibilityLabel={t("settings.language.title")}
              options={locale.CHOICES.map(([value, label]) => ({ value, label }))}
              selected={() => locale.appLocale() || "en"}
              onSelect={locale.setAppLocale}
            />
          }
        />
      </GroupCard>
    </GroupSection>
  );
}
