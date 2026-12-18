import { Image, Scroll, Text, View, token, type Accessor, type JSX } from "nsh";
import { t } from "nsh/i18n";
import { NativeIconButton } from "starter-native";
import { page as pageOf, pageTitle, sidebarSections } from "../app/pages";
import type { Route } from "../app/routes";
import * as nav from "../store/nav";
import { openPalette, openSettingsWindow, sidebarRail, toggleRail, toggleSidebar } from "../store/shell";
import { Button, IconSvgButton } from "../ui/Button";
import { hasWindowMaterial, liquidGlass, useGlass } from "../ui/Glass";
import { COMMAND, GEAR, SIDEBAR, lucide, svgUri } from "../ui/Icons";
import { glassHover, glassSelected, glassSelectedEdge, glassSelectedTint, withAlpha } from "../ui/Tokens";
import { TITLE_BAR, desktop, onIos, onMacos } from "./host";
import { animated, motion, sidebarOnLeft } from "./Pane";

const RAIL_WIDTH = 52;
const WIDTH = 232;
const ROW_HEIGHT = 30;
const ROW_GAP = 2;
const ICON = 16;
const HOVER = 0.5;
const CAPSULE = 15;
const CORNER = 6;

function hoverFill(glass: Accessor<boolean>): string {
  return glass() ? glassHover() : withAlpha(token("accent"), HOVER);
}

const ICON_STYLE = { width: ICON, height: ICON };

function sidebarToolButton(symbol: string, svg: string, label: string, onPress: () => void, testID?: string): JSX.Element {
  if (onMacos() || onIos()) {
    return (
      <View testID={testID}>
        <NativeIconButton symbol={symbol} text={label} onPress={onPress} />
      </View>
    );
  }
  return <IconSvgButton testID={testID} svg={svg} name={label} onPress={onPress} />;
}

function RailToggle(props: { glass: Accessor<boolean> }): JSX.Element {
  const glass = props.glass;
  const label = () => (sidebarRail() ? t("shell.sidebar.expand") : t("shell.sidebar.collapse"));
  if (onMacos() || onIos()) {
    return (
      <View testID="sidebar-rail-toggle" role="button" accessibilityLabel={label()} onPress={() => animated(toggleRail)}>
        <NativeIconButton
          symbol={sidebarRail() ? "arrow.right.to.line" : "arrow.left.to.line"}
          text={label()}
          onPress={() => animated(toggleRail)}
        />
      </View>
    );
  }
  return (
    <Button
      variant="ghost"
      onPress={() => animated(toggleRail)}
      name={label()}
      testID="sidebar-rail-toggle"
      class="flex-row items-center justify-center rounded-full"
      style={{ width: 30, height: 30, paddingHorizontal: 0 }}
      hoverStyle={{ backgroundColor: hoverFill(glass) }}
      focusStyle={{ outlineWidth: 2, outlineOffset: -2, outlineColor: token("ring") }}
    >
      <Image src={svgUri(SIDEBAR)} style={{ ...ICON_STYLE, tintColor: token("muted-foreground") }} />
    </Button>
  );
}

function SidebarRow(props: { route: Route; glass: Accessor<boolean> }): JSX.Element {
  const { route, glass } = props;
  const page = pageOf(route);
  const liquid = () => liquidGlass();
  const capsule = () => glass() && !liquidGlass();
  const active = () => nav.current() === route;
  const iconTint = () => (active() ? token("foreground") : token("muted-foreground"));
  const textTint = () => (active() ? token("foreground") : token("muted-foreground"));
  return (
    <Button
      variant="ghost"
      onPress={() => nav.open(route)}
      name={pageTitle(page)}
      selected={active()}
      testID={`nav-${page.key}`}
      class="w-full flex-row items-center gap-2"
      style={{
        height: ROW_HEIGHT,
        paddingHorizontal: sidebarRail() ? 0 : 8,
        justifyContent: sidebarRail() ? "center" : "flex-start",
        borderRadius: glass() ? CAPSULE : CORNER,
        borderWidth: capsule() ? 1 : 0,
        borderColor: "transparent",
        transitionProperty: "background-color, border-color, color",
        transitionDuration: motion("fast"),
      }}
      hoverStyle={{ backgroundColor: hoverFill(glass) }}
      focusStyle={{ outlineWidth: 2, outlineOffset: -2, outlineColor: token("ring") }}
      selectedStyle={{
        backgroundColor: !glass() ? token("accent") : liquid() ? "transparent" : glassSelected(),
        borderColor: capsule() ? glassSelectedEdge() : "transparent",
        glassEffect: glass() && liquid() ? "regular interactive" : "none",
        backdropFilter: glass() && liquid() ? "blur(24px) saturate(1.6)" : undefined,
        glassTintColor: glass() && liquid() ? glassSelectedTint() : undefined,
      }}
    >
      <View class="flex-1 flex-row items-center gap-2" style={{ justifyContent: sidebarRail() ? "center" : "flex-start" }}>
        <View
          class="items-center justify-center rounded-[6px]"
          style={{
            width: 22,
            height: 22,
            backgroundColor: active() ? withAlpha(token("foreground"), 0.08) : "transparent",
          }}
        >
          <Image src={svgUri(lucide(page.icon))} style={{ width: 15, height: 15, tintColor: iconTint() }} />
        </View>
        <If when={!sidebarRail()}>
          {() => (
            <Text
              class="flex-1 text-[13px]"
              style={{
                color: textTint(),
                fontWeight: active() ? "600" : "400",
                numberOfLines: 1,
              }}
            >
              {pageTitle(page)}
            </Text>
          )}
        </If>
      </View>
    </Button>
  );
}

export function Sidebar(): JSX.Element {
  const glass = useGlass();
  const onMaterial = () => hasWindowMaterial(glass());
  return (
    <View
      testID="shell-sidebar"
      class="flex-col"
      style={{
        width: sidebarRail() ? RAIL_WIDTH : WIDTH,
        backgroundColor: onMaterial() ? "transparent" : token("card"),
        borderRightWidth: onMaterial() || !sidebarOnLeft() ? 0 : 1,
        borderLeftWidth: onMaterial() || sidebarOnLeft() ? 0 : 1,
        borderColor: withAlpha(token("border"), 0.75),
      }}
    >
      <View
        class="flex-row items-center"
        style={{
          height: TITLE_BAR,
          paddingHorizontal: sidebarRail() ? 10 : 10,
          justifyContent: sidebarRail() ? "center" : "flex-end",
          gap: 4,
        }}
        desktop={{ windowDrag: true }}
      >
        <If when={!sidebarRail()}>
          {() => (
            <View class="flex-row items-center" style={{ gap: 4 }}>
              {sidebarToolButton("command", COMMAND, t("shell.palette.label"), openPalette, "sidebar-command")}
              {sidebarToolButton(
                sidebarOnLeft() ? "sidebar.left" : "sidebar.right",
                SIDEBAR,
                t("shell.sidebar.hide"),
                toggleSidebar,
                "sidebar-hide",
              )}
            </View>
          )}
        </If>
      </View>
      <Scroll class="flex-1">
        <View class="px-2 pb-4" style={{ gap: ROW_GAP }}>
          {sidebarSections().map((section) => (
            <View style={{ gap: ROW_GAP, paddingTop: section.titleKey === null ? 2 : 14 }}>
              <If when={section.titleKey !== null && !sidebarRail()}>
                {() => (
                  <Text
                    testID={`sidebar-section-${section.titleKey === null ? "" : section.titleKey.slice(section.titleKey.lastIndexOf(".") + 1)}`}
                    class="px-2.5 pb-1 text-[11px] font-medium"
                    style={{ color: withAlpha(token("muted-foreground"), 0.85) }}
                  >
                    {section.titleKey === null ? "" : t(section.titleKey)}
                  </Text>
                )}
              </If>
              {section.routes.map((route) => (
                <SidebarRow route={route} glass={glass} />
              ))}
            </View>
          ))}
        </View>
      </Scroll>
      <View
        class="flex-row items-center"
        style={{
          height: 44,
          paddingHorizontal: sidebarRail() ? 10 : 10,
          justifyContent: sidebarRail() ? "center" : "space-between",
        }}
      >
        <If when={!sidebarRail()}>
          {() =>
            sidebarToolButton(
              "gearshape",
              GEAR,
              t("settings.title"),
              () => (desktop() ? openSettingsWindow() : nav.open("settings")),
              "sidebar-settings",
            )
          }
        </If>
        <RailToggle glass={glass} />
      </View>
    </View>
  );
}
