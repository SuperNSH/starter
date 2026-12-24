import { platform, Text, token, View, windowSize, type JSX } from "nsh";
import { t } from "nsh/i18n";
import * as appearance from "../../../store/appearance";
import { INTERFACE_STYLES } from "../../../store/appearance/model";
import { ChoiceButton } from "../../../ui/Button";
import { SwitchRow } from "../../../ui/Controls";
import { PaneArt, SchemeArt, StyleArt } from "../../../ui/Art";
import { GroupRow } from "../../../ui/GroupCard";
import { Tile, TileGroup } from "../../../ui/Tile";
import * as design from "../../../ui/Design";

export function styleTileWidth(window: number): number {
  const full = design.settings.schemeTile.width;
  if (window < design.settings.fourAcross) return full;
  const room = window - design.settings.phoneCardRoom - design.settings.styleGap * (INTERFACE_STYLES.length - 1);
  return Math.min(full, Math.floor(room / INTERFACE_STYLES.length) - design.space.tile.outset);
}

export function styleGroupWidth(window: number): number | undefined {
  return window < design.settings.fourAcross ? (design.settings.schemeTile.width + design.space.tile.outset) * 2 + design.settings.styleGap : undefined;
}

function Caption(props: { text: string }): JSX.Element {
  return (
    <Text class="text-xs font-medium" style={{ color: token("muted-foreground") }}>
      {props.text}
    </Text>
  );
}

export function SchemeRow(): JSX.Element {
  return (
    <View class="flex-col gap-2">
      <Caption text={t("settings_appearance.scheme")} />
      <TileGroup class="-mx-1" accessibilityLabel={t("settings_appearance.scheme")}>
        <Tile
          testID="settings-scheme-auto"
          label={t("settings_appearance.scheme_auto")}
          width={design.settings.schemeTile.width}
          height={design.settings.schemeTile.height}
          selected={appearance.schemeChoice() === "auto"}
          onPress={() => appearance.setSchemeChoice("auto")}
        >
          <SchemeArt scheme="auto" />
        </Tile>
        <Tile
          testID="settings-scheme-light"
          label={t("settings_appearance.scheme_light")}
          width={design.settings.schemeTile.width}
          height={design.settings.schemeTile.height}
          selected={appearance.schemeChoice() === "light"}
          onPress={() => appearance.setSchemeChoice("light")}
        >
          <SchemeArt scheme="light" />
        </Tile>
        <Tile
          testID="settings-scheme-dark"
          label={t("settings_appearance.scheme_dark")}
          width={design.settings.schemeTile.width}
          height={design.settings.schemeTile.height}
          selected={appearance.schemeChoice() === "dark"}
          onPress={() => appearance.setSchemeChoice("dark")}
        >
          <SchemeArt scheme="dark" />
        </Tile>
      </TileGroup>
    </View>
  );
}

const STYLE_LABELS = {
  glass: "settings_appearance.style_glass",
  classic: "settings_appearance.style_classic",
  transparent: "settings_appearance.style_transparent",
  solid: "settings_appearance.style_solid",
} as const;

const STYLE_NOTES = {
  glass: "settings_appearance.style_glass_note",
  classic: "settings_appearance.style_classic_note",
  transparent: "settings_appearance.style_transparent_note",
  solid: "settings_appearance.style_solid_note",
} as const;

function styleNote(): string {
  if (!appearance.offersMaterials()) return t("settings_appearance.contrast_note");
  if (appearance.appearance() === "light") return t("settings_appearance.light_note");
  return t(STYLE_NOTES[appearance.interfaceStyle()]);
}

export function StyleRow(): JSX.Element {
  return (
    <View class="flex-col gap-2">
      <Caption text={t("settings_appearance.style")} />
      <TileGroup
        class="-mx-1"
        style={platform.desktop ? undefined : { gap: design.settings.styleGap, maxWidth: styleGroupWidth(windowSize().width) }}
        testID="settings-interface-style"
        accessibilityLabel={t("settings_appearance.style")}
      >
        {INTERFACE_STYLES.map((style) => (
          <Tile
            testID={`settings-style-${style}`}
            label={t(STYLE_LABELS[style])}
            width={platform.desktop ? design.settings.schemeTile.width : styleTileWidth(windowSize().width)}
            height={design.settings.schemeTile.height}
            selected={appearance.material() === style}
            disabled={style !== "solid" && !appearance.offersMaterials()}
            onPress={() => appearance.setInterfaceStyle(style)}
          >
            <StyleArt style={style} />
          </Tile>
        ))}
      </TileGroup>
      <Text testID="settings-style-note" class="text-xs" style={{ color: token("muted-foreground") }}>
        {styleNote()}
      </Text>
    </View>
  );
}

export function TintRow(): JSX.Element {
  return (
    <GroupRow
      label={t("settings_appearance.tint")}
      description={appearance.interfaceStyle() === "glass" ? t("settings_appearance.tint_note") : t("settings_appearance.tint_unavailable")}
      control={
        <SwitchRow
          label=""
          name={t("settings_appearance.tint")}
          testID="settings-tint"
          checked={appearance.tintWithTheme}
          disabled={appearance.interfaceStyle() !== "glass"}
          onChange={(on) => appearance.setTintWithTheme(on)}
        />
      }
    />
  );
}

export function PaneRow(): JSX.Element {
  return (
    <View class="flex-col gap-2 py-3">
      <Caption text={t("settings_appearance.pane")} />
      <TileGroup class="-mx-1" accessibilityLabel={t("settings_appearance.pane")}>
        <Tile
          testID="settings-pane-comfortable"
          label={t("settings_appearance.pane_comfortable")}
          width={design.settings.paneTile.width}
          height={design.settings.paneTile.height}
          selected={appearance.paneStyle() === "comfortable"}
          onPress={() => appearance.setPaneStyle("comfortable")}
        >
          <PaneArt pane="comfortable" />
        </Tile>
        <Tile
          testID="settings-pane-compact"
          label={t("settings_appearance.pane_compact")}
          width={design.settings.paneTile.width}
          height={design.settings.paneTile.height}
          selected={appearance.paneStyle() === "compact"}
          onPress={() => appearance.setPaneStyle("compact")}
        >
          <PaneArt pane="compact" />
        </Tile>
      </TileGroup>
    </View>
  );
}

export function SidebarRow(): JSX.Element {
  return (
    <If when={platform.desktop}>
      <GroupRow
        label={t("settings_appearance.sidebar")}
        control={
          <View class="flex-row flex-wrap gap-2">
            <ChoiceButton
              testID="settings-sidebar-left"
              name={t("settings_appearance.sidebar_left")}
              selected={appearance.sidebarSide() === "left"}
              onPress={() => appearance.setSidebarSide("left")}
            >
              {t("settings_appearance.sidebar_left")}
            </ChoiceButton>
            <ChoiceButton
              testID="settings-sidebar-right"
              name={t("settings_appearance.sidebar_right")}
              selected={appearance.sidebarSide() === "right"}
              onPress={() => appearance.setSidebarSide("right")}
            >
              {t("settings_appearance.sidebar_right")}
            </ChoiceButton>
          </View>
        }
      />
    </If>
  );
}

function AnimationChoices(): JSX.Element {
  return (
    <View class="flex-row flex-wrap gap-2">
      <ChoiceButton
        testID="settings-animation-snappy"
        name={t("settings_appearance.animation_snappy")}
        selected={appearance.animationStyle() === "snappy"}
        onPress={() => appearance.setAnimationStyle("snappy")}
      >
        {t("settings_appearance.animation_snappy")}
      </ChoiceButton>
      <ChoiceButton
        testID="settings-animation-natural"
        name={t("settings_appearance.animation_natural")}
        selected={appearance.animationStyle() === "natural"}
        onPress={() => appearance.setAnimationStyle("natural")}
      >
        {t("settings_appearance.animation_natural")}
      </ChoiceButton>
      <ChoiceButton
        testID="settings-animation-off"
        name={t("settings_appearance.animation_off")}
        selected={appearance.animationStyle() === "off"}
        onPress={() => appearance.setAnimationStyle("off")}
      >
        {t("settings_appearance.animation_off")}
      </ChoiceButton>
    </View>
  );
}

export function AnimationRow(): JSX.Element {
  return (
    <If
      when={platform.desktop}
      else={
        <View class="flex-col gap-2 py-3">
          <Text class="text-sm font-medium" style={{ color: token("foreground") }}>
            {t("settings_appearance.animation")}
          </Text>
          <AnimationChoices />
        </View>
      }
    >
      <GroupRow first label={t("settings_appearance.animation")} control={<AnimationChoices />} />
    </If>
  );
}
