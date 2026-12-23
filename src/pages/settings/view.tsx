import { Scroll, Text, View, platform, signal, token, type JSX } from "nsh";
import { t } from "nsh/i18n";
import * as config from "../../store/config";
import * as locale from "../../store/locale";
import * as nav from "../../store/nav";
import { settingsWindowOpen } from "../../store/shell";
import { AppIcon, type AppIconTone } from "../../ui/AppIcon";
import { Button, ChoiceButton } from "../../ui/Button";
import { SearchField, TextField } from "../../ui/Field";
import { GroupCard, GroupRow, GroupSection } from "../../ui/GroupCard";
import { DOWNLOAD, GEAR, GLOBE, PALETTE, SHIELD } from "../../ui/Icons";
import { PageBody, PageScroll, PageTopRoom, pageBottom } from "../../ui/Layout";
import { NavPill } from "../../ui/NavPill";
import { Muted } from "../../ui/Text";
import { withAlpha } from "../../ui/Tokens";
import { AccountCard } from "./account";
import { AppearanceCard } from "./appearance";
import { TelemetryCard } from "./telemetry";
import { UpdatesCard } from "./updates";
import { useGlass } from "../../ui/Glass";

type CategoryId = "general" | "appearance" | "themes" | "language" | "privacy" | "updates";

interface CategoryDef {
  id: CategoryId;
  label: () => string;
  tone: AppIconTone;
  svg: string;
  keywords: string;
  action?: () => void;
}

const CATEGORIES: readonly CategoryDef[] = [
  { id: "general", label: () => t("settings.account.title"), tone: "general", svg: GEAR, keywords: "account general profile name save sign in out" },
  { id: "appearance", label: () => t("settings.appearance.title"), tone: "appearance", svg: PALETTE, keywords: "appearance scheme dark light glass classic tint pane sidebar animation" },
  { id: "themes", label: () => t("settings_themes.title"), tone: "themes", svg: PALETTE, keywords: "theme themes palette color preset", action: () => nav.push("settings/themes") },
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
        height: 30,
        paddingHorizontal: 6,
        justifyContent: "flex-start",
        borderWidth: 0,
        borderRadius: glass() ? 15 : 6,
        backgroundColor: props.selected ? withAlpha(token("foreground"), 0.08) : "transparent",
      }}
      hoverStyle={{ backgroundColor: withAlpha(token("foreground"), 0.04) }}
      focusVisibleStyle={{ outlineWidth: 2, outlineOffset: -2, outlineColor: token("ring") }}
    >
      <View class="flex-1 flex-row items-center gap-2">
        <AppIcon tone={props.category.tone} svg={props.category.svg} size={20} />
        <Text
          class="flex-1 text-[13px]"
          style={{
            color: token("foreground"),
            fontWeight: props.selected ? "600" : "400",
            numberOfLines: 1,
          }}
        >
          {props.category.label()}
        </Text>
      </View>
    </Button>
  );
}

function SettingsSidebar(props: { query: string; onQuery: (value: string) => void; active: CategoryId; onPick: (cat: CategoryDef) => void; inWindow: boolean; top: number }): JSX.Element {
  const matches = () => {
    const q = props.query.trim().toLowerCase();
    if (!q) return null;
    return CATEGORIES.filter((c) => `${c.label()} ${c.keywords}`.toLowerCase().includes(q));
  };
  return (
    <View
      testID="settings-sidebar"
      class="flex-col gap-3 px-2.5"
      style={{
        width: 214,
        paddingTop: props.top + (props.inWindow && platform.os === "macos" ? 52 : 12),
        paddingBottom: props.inWindow ? 10 : pageBottom(10),
        borderRightWidth: 1,
        borderColor: token("border"),
        backgroundColor: "transparent",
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
                <Text testID="settings-search-empty" class="px-2.5 py-2 text-[12px]" style={{ color: token("muted-foreground") }}>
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

export function SettingsPage(): JSX.Element {
  const inWindow = () => settingsWindowOpen();
  const query = signal("");
  const active = signal<CategoryId>("general");
  const history = signal<CategoryId[]>([]);
  const forward = signal<CategoryId[]>([]);
  const isVisible = (id: CategoryId): boolean => {
    const q = query().trim().toLowerCase();
    if (!q) return true;
    const cat = categoryById(id);
    return `${cat.label()} ${cat.keywords}`.toLowerCase().includes(q);
  };
  const hasMatches = () => {
    const q = query().trim().toLowerCase();
    if (!q) return true;
    return CATEGORIES.some((c) => c.id !== "themes" && `${c.label()} ${c.keywords}`.toLowerCase().includes(q));
  };
  const goTo = (id: CategoryId) => {
    if (id === active()) return;
    history.update((h) => [...h, active()]);
    forward.set([]);
    active.set(id);
  };
  const back = () => {
    const h = history();
    if (h.length === 0) return;
    forward.update((f) => [active(), ...f]);
    active.set(h[h.length - 1]);
    history.set(h.slice(0, -1));
  };
  const fwd = () => {
    const f = forward();
    if (f.length === 0) return;
    history.update((h) => [...h, active()]);
    active.set(f[0]);
    forward.set(f.slice(1));
  };
  const pick = (cat: CategoryDef) => {
    goTo(cat.id);
    if (cat.action) cat.action();
  };
  const headerRoom = PageTopRoom();
  const headerSpace = () => (platform.desktop && inWindow() ? 0 : headerRoom());
  return (
    <View class="flex-1 flex-row">
      <If when={platform.desktop}>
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
      <View class="flex-1 flex-col">
        <If when={platform.desktop && inWindow()}>
          {() => (
            <View
              class="flex-row items-center gap-3 px-4"
              style={{ height: 52 }}
              desktop={{ windowDrag: true }}
            >
              <NavPill canBack={history().length > 0} canForward={forward().length > 0} onBack={back} onForward={fwd} />
              <Text role="header" class="flex-1 text-[13px] font-semibold" style={{ color: token("foreground") }}>
                {categoryById(active()).label()}
              </Text>
            </View>
          )}
        </If>
        <PageTopRoom.Provider value={headerSpace}>
        <PageScroll top={0} testID="settings-scroll" class="flex-1">
          <PageBody class="self-center max-w-[600px]">
            <If when={!hasMatches()}>
              <View testID="settings-body-empty" class="items-center justify-center py-12">
                <Text class="text-[13px]" style={{ color: token("muted-foreground") }}>
                  {t("settings.search.empty")}
                </Text>
              </View>
            </If>
            <If when={isVisible("general")}>
              <AccountCard />
            </If>
            <If when={isVisible("general")}>
              <NameCard />
            </If>
            <If when={isVisible("language")}>
              <LanguageCard />
            </If>
            <If when={isVisible("appearance")}>
              <AppearanceCard />
            </If>
            <If when={isVisible("privacy")}>
              <TelemetryCard />
            </If>
            <If when={isVisible("updates")}>
              <UpdatesCard />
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

function LanguageCard(): JSX.Element {
  return (
    <GroupSection title={t("settings.language.title")}>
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
