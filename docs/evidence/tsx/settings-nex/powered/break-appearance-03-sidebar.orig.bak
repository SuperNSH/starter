import { platform, View } from "nsh";
import { t } from "nsh/i18n";
import * as appearance from "../../../store/appearance";
import { ChoiceButton } from "../../../ui/Button";
import { SwitchRow } from "../../../ui/Controls";
import { PaneArt, SchemeArt, StyleArt } from "../../../ui/Art";
import { Tile, TileGroup } from "../../../ui/Tile";
import { Muted } from "../../../ui/Text";

const TILE_WIDTH = 132;
const TILE_HEIGHT = 92;

export function SchemeRow() {
  return (
    <View class="flex-col gap-1">
      <Muted>{t("settings_appearance.scheme")}</Muted>
      <TileGroup accessibilityLabel={t("settings_appearance.scheme")} class="flex-row flex-wrap gap-2">
        <Tile testID="settings-scheme-auto" label={t("settings_appearance.scheme_auto")} width={TILE_WIDTH} height={TILE_HEIGHT}
          selected={appearance.schemeChoice() === "auto"} onPress={() => appearance.setSchemeChoice("auto")}>
          <SchemeArt scheme="auto" />
        </Tile>
        <Tile testID="settings-scheme-light" label={t("settings_appearance.scheme_light")} width={TILE_WIDTH} height={TILE_HEIGHT}
          selected={appearance.schemeChoice() === "light"} onPress={() => appearance.setSchemeChoice("light")}>
          <SchemeArt scheme="light" />
        </Tile>
        <Tile testID="settings-scheme-dark" label={t("settings_appearance.scheme_dark")} width={TILE_WIDTH} height={TILE_HEIGHT}
          selected={appearance.schemeChoice() === "dark"} onPress={() => appearance.setSchemeChoice("dark")}>
          <SchemeArt scheme="dark" />
        </Tile>
      </TileGroup>
    </View>
  );
}

export function StyleRow() {
  return (
    <View class="flex-col gap-1">
      <Muted>{t("settings_appearance.style")}</Muted>
      <TileGroup testID="settings-interface-style" accessibilityLabel={t("settings_appearance.style")} class="flex-row flex-wrap gap-2">
        <Tile testID="settings-style-classic" label={t("settings_appearance.style_classic")} width={TILE_WIDTH} height={TILE_HEIGHT}
          selected={appearance.interfaceStyle() === "classic"} onPress={() => appearance.setInterfaceStyle("classic")}>
          <StyleArt style="classic" />
        </Tile>
        <Tile testID="settings-style-glass" label={t("settings_appearance.style_glass")} width={TILE_WIDTH} height={TILE_HEIGHT}
          selected={appearance.interfaceStyle() === "glass"} disabled={!appearance.offersGlass()}
          onPress={() => appearance.setInterfaceStyle("glass")}>
          <StyleArt style="glass" />
        </Tile>
      </TileGroup>
      <If when={!appearance.offersGlass()}>
        <Muted>{t("settings_appearance.glass_unavailable")}</Muted>
      </If>
    </View>
  );
}

export function TintRow() {
  return (
    <View class="flex-col gap-1">
      <SwitchRow
        label={t("settings_appearance.tint")}
        testID="settings-tint"
        checked={appearance.tintWithTheme}
        disabled={appearance.interfaceStyle() !== "glass"}
        onChange={(on) => appearance.setTintWithTheme(on)}
      />
      <Muted>{appearance.interfaceStyle() === "glass" ? t("settings_appearance.tint_note") : t("settings_appearance.tint_unavailable")}</Muted>
    </View>
  );
}

export function PaneRow() {
  return (
    <View class="flex-col gap-1">
      <Muted>{t("settings_appearance.pane")}</Muted>
      <TileGroup accessibilityLabel={t("settings_appearance.pane")} class="flex-row flex-wrap gap-2">
        <Tile testID="settings-pane-comfortable" label={t("settings_appearance.pane_comfortable")} width={TILE_WIDTH} height={TILE_HEIGHT}
          selected={appearance.paneStyle() === "comfortable"} onPress={() => appearance.setPaneStyle("comfortable")}>
          <PaneArt pane="comfortable" />
        </Tile>
        <Tile testID="settings-pane-compact" label={t("settings_appearance.pane_compact")} width={TILE_WIDTH} height={TILE_HEIGHT}
          selected={appearance.paneStyle() === "compact"} onPress={() => appearance.setPaneStyle("compact")}>
          <PaneArt pane="compact" />
        </Tile>
      </TileGroup>
    </View>
  );
}

export function SidebarRow() {
  return (
    <If when={platform.desktop}>
      <View class="flex-col gap-1">
        <Muted>{t("settings_appearance.sidebar")}</Muted>
        <View class="flex-row flex-wrap gap-2">
          <ChoiceButton testID="settings-sidebar-left" name={t("settings_appearance.sidebar_left")} selected={appearance.sidebarSide() === "left"} onPress={() => appearance.setSidebarSide("left")}>
            {t("settings_appearance.sidebar_left")}
          </ChoiceButton>
          <ChoiceButton testID="settings-sidebar-right" name={t("settings_appearance.sidebar_right")} selected={appearance.sidebarSide() === "right"} onPress={() => appearance.setSidebarSide("right")}>
            {t("settings_appearance.sidebar_right")}
          </ChoiceButton>
        </View>
      </View>
    </If>
  );
}

export function AnimationRow() {
  return (
    <View class="flex-col gap-1">
      <Muted>{t("settings_appearance.animation")}</Muted>
      <View class="flex-row flex-wrap gap-2">
        <ChoiceButton testID="settings-animation-snappy" name={t("settings_appearance.animation_snappy")} selected={appearance.animationStyle() === "snappy"} onPress={() => appearance.setAnimationStyle("snappy")}>
          {t("settings_appearance.animation_snappy")}
        </ChoiceButton>
        <ChoiceButton testID="settings-animation-natural" name={t("settings_appearance.animation_natural")} selected={appearance.animationStyle() === "natural"} onPress={() => appearance.setAnimationStyle("natural")}>
          {t("settings_appearance.animation_natural")}
        </ChoiceButton>
        <ChoiceButton testID="settings-animation-off" name={t("settings_appearance.animation_off")} selected={appearance.animationStyle() === "off"} onPress={() => appearance.setAnimationStyle("off")}>
          {t("settings_appearance.animation_off")}
        </ChoiceButton>
      </View>
    </View>
  );
}
