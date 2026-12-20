import { Image, Scroll, Text, View, token, type Accessor, type JSX } from "nsh";
import { t } from "nsh/i18n";
import { page as pageOf, pageTitle, sidebarSections } from "../app/pages";
import type { Route } from "../app/routes";
import * as nav from "../store/nav";
import { sidebarRail, toggleRail } from "../store/shell";
import { togglePalette } from "./Palette";
import { Button } from "../ui/Button";
import { GlassIconButton } from "../ui/GlassButton";
import { ScrollEdge } from "../ui/ScrollEdge";
import { showSettings } from "./SettingsWindow";
import { hasWindowMaterial, liquidGlass, useGlass } from "../ui/Glass";
import { COMMAND, GEAR, SIDEBAR, lucide, svgUri } from "../ui/Icons";
import { glassHover, glassSelected, glassSelectedEdge, glassSelectedTint, withAlpha } from "../ui/Tokens";
import { TITLE_BAR } from "./host";
import { animated, motion, sidebarOnLeft, toggleSidebarAnimated } from "./Pane";

const RAIL_WIDTH = 52;
const WIDTH = 232;
const ROW_HEIGHT = 30;
const ROW_GAP = 2;
const FOOTER = 44;
const HOVER = 0.5;
const CAPSULE = 15;
const CORNER = 6;

function hoverFill(glass: Accessor<boolean>): string {
  return glass() ? glassHover() : withAlpha(token("accent"), HOVER);
}


function sidebarToolButton(svg: string, label: string, onPress: () => void, testID?: string): JSX.Element {
  return <GlassIconButton testID={testID} svg={svg} name={label} onPress={onPress} />;
}

function RailToggle(): JSX.Element {
  const label = () => (sidebarRail() ? t("shell.sidebar.expand") : t("shell.sidebar.collapse"));
  return <GlassIconButton testID="sidebar-rail-toggle" svg={SIDEBAR} name={label()} onPress={() => animated(toggleRail)} />;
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
      focusVisibleStyle={{ outlineWidth: 2, outlineOffset: -2, outlineColor: token("ring") }}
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
      <View class="flex-1">
        <Scroll testID="sidebar-scroll" style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}>
          <View class="px-2" style={{ gap: ROW_GAP, paddingTop: TITLE_BAR, paddingBottom: FOOTER + 16 }}>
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
        <ScrollEdge side="top" height={TITLE_BAR + 20} surface={onMaterial() ? undefined : token("card")} testID="sidebar-edge-top" />
        <ScrollEdge side="bottom" height={FOOTER + 20} surface={onMaterial() ? undefined : token("card")} testID="sidebar-edge-bottom" />
        <View
          class="flex-row items-center"
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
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
                {sidebarToolButton(COMMAND, t("shell.palette.label"), togglePalette, "sidebar-command")}
                {sidebarToolButton(
                  SIDEBAR,
                  t("shell.sidebar.hide"),
                  toggleSidebarAnimated,
                  "sidebar-hide",
                )}
              </View>
            )}
          </If>
        </View>
        <View
          class="flex-row items-center"
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            height: FOOTER,
            pointerEvents: "box-none",
            paddingHorizontal: sidebarRail() ? 10 : 10,
            justifyContent: sidebarRail() ? "center" : "space-between",
          }}
        >
          <If when={!sidebarRail()}>
            {() =>
              sidebarToolButton(
                GEAR,
                t("settings.title"),
                showSettings,
                "sidebar-settings",
              )
            }
          </If>
          <RailToggle />
        </View>
        </View>
    </View>
  );
}
