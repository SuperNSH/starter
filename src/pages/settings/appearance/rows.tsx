import { platform, View, windowSize, type JSX } from "nsh";
import { t } from "nsh/i18n";
import * as appearance from "../../../store/appearance";
import { INTERFACE_STYLES, type AnimationStyle, type SidebarSide } from "../../../store/appearance/model";
import { SwitchRow } from "../../../ui/Controls";
import { PaneArt, SchemeArt, StyleArt } from "../../../ui/Art";
import { webGlass } from "../../../ui/Glass";
import { GroupRow } from "../../../ui/GroupCard";
import { Segmented } from "../../../ui/Segmented";
import { Caption, RowLabel } from "../../../ui/Text";
import { Tile, TileGroup } from "../../../ui/Tile";
import * as design from "../../../ui/Design";

export function styleTileWidth(window: number): number {
  const full = design.settings.schemeTile.width;
  if (window < design.settings.fourAcross) return full;
  const room = window - design.settings.phoneCardRoom - design.space.xs * (INTERFACE_STYLES.length - 1);
  return Math.min(full, Math.floor(room / INTERFACE_STYLES.length) - design.space.sm);
}

export function styleGroupWidth(window: number): number | undefined {
  return window < design.settings.fourAcross ? (design.settings.schemeTile.width + design.space.sm) * 2 + design.space.xs : undefined;
}

export function SchemeRow(): JSX.Element {
  return (
    <View class="flex-col gap-2">
      <Caption>{t("settings_appearance.scheme")}</Caption>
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
  const style = appearance.interfaceStyle();
  if (appearance.appearance() === "light" && !(webGlass() && style === "glass")) {
    return webGlass() ? t("settings_appearance.light_glass_note") : t("settings_appearance.light_note");
  }
  return t(STYLE_NOTES[style]);
}

export function StyleRow(): JSX.Element {
  return (
    <View class="flex-col gap-2">
      <Caption>{t("settings_appearance.style")}</Caption>
      <TileGroup
        class="-mx-1"
        style={platform.desktop ? undefined : { gap: design.space.xs, maxWidth: styleGroupWidth(windowSize().width) }}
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
      <Caption testID="settings-style-note">{styleNote()}</Caption>
    </View>
  );
}

export function TintRow(): JSX.Element {
  return (
    <GroupRow
      label={t("settings_appearance.tint")}
      description={appearance.material() === "glass" ? t("settings_appearance.tint_note") : t("settings_appearance.tint_unavailable")}
      control={
        <SwitchRow
          label=""
          name={t("settings_appearance.tint")}
          testID="settings-tint"
          checked={appearance.tintWithTheme}
          disabled={appearance.material() !== "glass"}
          onChange={(on) => appearance.setTintWithTheme(on)}
        />
      }
    />
  );
}

export function PaneRow(): JSX.Element {
  return (
    <View class="flex-col gap-2 py-3">
      <Caption>{t("settings_appearance.pane")}</Caption>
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
    <GroupRow
      label={t("settings_appearance.sidebar")}
      control={
        <Segmented
          testID="settings-sidebar-side"
          accessibilityLabel={t("settings_appearance.sidebar")}
          options={[
            { value: "left", label: t("settings_appearance.sidebar_left"), testID: "settings-sidebar-left" },
            { value: "right", label: t("settings_appearance.sidebar_right"), testID: "settings-sidebar-right" },
          ]}
          selected={appearance.sidebarSide}
          onSelect={(side) => appearance.setSidebarSide(side as SidebarSide)}
        />
      }
    />
  );
}

function AnimationChoices(): JSX.Element {
  return (
    <Segmented
      testID="settings-animation"
      accessibilityLabel={t("settings_appearance.animation")}
      options={[
        { value: "snappy", label: t("settings_appearance.animation_snappy"), testID: "settings-animation-snappy" },
        { value: "natural", label: t("settings_appearance.animation_natural"), testID: "settings-animation-natural" },
        { value: "off", label: t("settings_appearance.animation_off"), testID: "settings-animation-off" },
      ]}
      selected={appearance.animationStyle}
      onSelect={(style) => appearance.setAnimationStyle(style as AnimationStyle)}
    />
  );
}

export function AnimationRow(): JSX.Element {
  return (
    <If
      when={platform.desktop}
      else={
        <View class="flex-col gap-2 py-3">
          <RowLabel>{t("settings_appearance.animation")}</RowLabel>
          <AnimationChoices />
        </View>
      }
    >
      <GroupRow first label={t("settings_appearance.animation")} control={<AnimationChoices />} />
    </If>
  );
}
