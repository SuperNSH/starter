import { Scroll, Text, View, effect, platform, signal, token, untracked, type JSX } from "nsh";
import { t } from "nsh/i18n";
import * as config from "../../store/config";
import * as locale from "../../store/locale";
import * as nav from "../../store/nav";
import { themeId } from "../../app/routes";
import { SettingsContained, settingsTarget } from "../../store/shell";
import { AppIcon, type AppIconTone } from "../../ui/AppIcon";
import { Button, ChoiceButton } from "../../ui/Button";
import { SearchField, TextField } from "../../ui/Field";
import { useGlass } from "../../ui/Glass";
import { GroupCard, GroupRow, GroupSection } from "../../ui/GroupCard";
import { DOWNLOAD, GEAR, GLOBE, PALETTE, SHIELD } from "../../ui/Icons";
import { PageBody, PageScroll, PageTopRoom, pageBottom, wideLayout } from "../../ui/Layout";
import { NavPill } from "../../ui/NavPill";
import { Muted } from "../../ui/Text";
import * as design from "../../ui/Design";
import { glassSelected, RADIUS_CONTROL, withAlpha } from "../../ui/Tokens";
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
  return (
    <Button
      variant="ghost"
      name={props.category.label()}
      selected={props.selected}
      testID={`settings-nav-${props.category.id}`}
      onPress={props.onPress}
      class="w-full flex-row items-center gap-2"
      style={{
        height: design.settings.row.height,
        minHeight: design.settings.row.height,
        paddingHorizontal: design.settings.row.padding,
        justifyContent: "flex-start",
        borderWidth: design.border.hairline,
        borderColor: props.selected ? token("border") : "transparent",
        borderRadius: RADIUS_CONTROL,
        backgroundColor: props.selected ? (glass() ? glassSelected() : token("sidebar-accent")) : "transparent",
      }}
      hoverStyle={props.selected ? {} : { backgroundColor: withAlpha(token("foreground"), design.settings.navHover) }}
      focusVisibleStyle={{ outlineWidth: design.focus.width, outlineOffset: design.focus.inset, outlineColor: token("ring") }}
    >
      <View class="flex-1 flex-row items-center gap-2">
        <AppIcon tone={props.category.tone} svg={props.category.svg} size={design.settings.navIcon} />
        <Text
          class="flex-1"
          style={{
            fontSize: design.settings.font.nav,
            color: token("foreground"),
            fontWeight: props.selected ? design.weight.semibold : design.weight.regular,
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
        paddingTop: props.top + (props.inWindow && platform.os === "macos" ? design.settings.titleBar : design.settings.sidebarEnd),
        paddingBottom: props.inWindow ? design.settings.sidebarEnd : pageBottom(design.settings.sidebarEnd),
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
                <View class="flex-col gap-0.5">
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
                <Text testID="settings-search-empty" class="px-2 py-2 text-xs" style={{ color: token("muted-foreground") }}>
                  {t("settings.search.empty")}
                </Text>
              }
            >
              {() => (
                <View class="flex-col gap-0.5">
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
  const inWindow = () => contained;
  const columns = () => platform.desktop && (platform.os !== "web" || inWindow() || wideLayout());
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
  const back = () => {
    if (editingTheme() !== null) {
      editingTheme.set(null);
      return;
    }
    const h = history();
    if (h.length === 0) return;
    forward.update((f) => [active(), ...f]);
    active.set(h[h.length - 1]);
    history.set(h.slice(0, -1));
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
      <View class="flex-1 flex-col" style={{ backgroundColor: token("background") }}>
        <If when={platform.desktop && inWindow()}>
          {() => (
            <View class="flex-row items-center gap-3 px-5" style={{ height: design.settings.titleBar }} desktop={{ windowDrag: true }}>
              <NavPill canBack={editingTheme() !== null || history().length > 0} canForward={forward().length > 0} onBack={back} onForward={fwd} />
              <Text role="header" class="flex-1 text-base font-semibold" style={{ color: token("foreground") }}>
                {detailTitle()}
              </Text>
            </View>
          )}
        </If>
        <PageTopRoom.Provider value={headerSpace}>
          <PageScroll top={0} testID="settings-scroll" class="flex-1">
            <PageBody class="self-center" style={{ maxWidth: design.settings.pageWidth.main }}>
              <If
                when={columns()}
                else={
                  <>
                    <AccountCard />
                    <NameCard />
                    <LanguageCard />
                    <AppearanceCard />
                    <TelemetryCard />
                    <UpdatesCard />
                  </>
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
      <GroupCard class="gap-3 py-3">
        <TextField
          testID="settings-name"
          accessibilityLabel={t("settings.name.title")}
          value={name()}
          onChange={(text) => {
            name.set(text);
            saved.set(false);
          }}
        />
        <View class="flex-row flex-wrap items-center gap-3">
          <View testID="settings-save">
            <Button name={t("settings.name.save")} onPress={save}>
              {t("settings.name.save")}
            </Button>
          </View>
          <If when={saved()}>
            <Muted>{t("settings.name.saved")}</Muted>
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
            <View class="flex-row flex-wrap gap-2">
              {locale.CHOICES.map(([code, name]) => (
                <ChoiceButton name={name} selected={(locale.appLocale() || "en") === code} onPress={() => locale.setAppLocale(code)}>
                  {name}
                </ChoiceButton>
              ))}
            </View>
          }
        />
      </GroupCard>
    </GroupSection>
  );
}
