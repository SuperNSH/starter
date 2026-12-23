import { Image, Scroll, Text, View, token, type Accessor, type JSX, signal } from "nsh";
import { t } from "nsh/i18n";
import { page as pageOf, pageTitle, sidebarSections } from "../app/pages";
import type { Route } from "../app/routes";
import * as nav from "../store/nav";
import { resetSidebarWidth, setSidebarWidth, sidebarRail, sidebarWidth, toggleRail } from "../store/shell";
import { togglePalette } from "./Palette";
import { Button } from "../ui/Button";
import { GlassIconButton, glassPress, glassSide, glassSurface } from "../ui/GlassButton";
import { edgeMask, ScrollEdge } from "../ui/ScrollEdge";
import { showSettings } from "./SettingsWindow";
import { hasWindowMaterial, liquidGlass, useGlass } from "../ui/Glass";
import { COMMAND, GEAR, SIDEBAR, lucide, svgUri } from "../ui/Icons";
import { glassHover, glassSelected, glassSelectedEdge, glassSelectedTint, withAlpha } from "../ui/Tokens";
import { TITLE_BAR } from "./host";
import { animated, comfortable, motion, sidebarOnLeft } from "./Pane";

const RAIL_WIDTH = 52;
const ROW_HEIGHT = 30;
const ROW_GAP = 2;
const BUBBLE_GAP = 6;
const FOOTER = 44;
const EASE_IN = 24;
export const EDGE_FULL = 0;
const HOVER = 0.04;
const SELECTED = 0.08;
const CAPSULE = 15;
const CORNER = 6;

function hoverFill(glass: Accessor<boolean>): string {
  return glass() ? glassHover() : withAlpha(token("foreground"), HOVER);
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
  const rail = () => sidebarRail();
  const bubble = () => rail() && glass();
  const iconTint = () => (active() ? (rail() ? token("primary") : token("foreground")) : token(bubble() ? "foreground" : "muted-foreground"));
  const textTint = () => (active() ? token("foreground") : token("muted-foreground"));
  return (
    <Button
      variant="ghost"
      onPress={() => nav.open(route)}
      name={pageTitle(page)}
      selected={active()}
      testID={`nav-${page.key}`}
      class="w-full flex-row items-center gap-2"
      style={[{
        height: ROW_HEIGHT,
        paddingHorizontal: sidebarRail() ? 0 : 8,
        justifyContent: sidebarRail() ? "center" : "flex-start",
        borderRadius: glass() ? CAPSULE : CORNER,
        borderWidth: capsule() ? 1 : 0,
        borderColor: "transparent",
        transitionProperty: "background-color, border-color, color",
        transitionDuration: motion("fast"),
      }, bubble() ? { ...glassSurface(true, "regular", null), width: glassSide(), height: glassSide(), minHeight: glassSide(), borderRadius: glassSide() / 2, alignSelf: "center" } : {}]}
      activeStyle={bubble() ? glassPress() : undefined}
      hoverStyle={rail() ? { opacity: 0.8 } : { backgroundColor: hoverFill(glass) }}
      focusVisibleStyle={{ outlineWidth: 2, outlineOffset: -2, outlineColor: token("ring") }}
      selectedStyle={rail() && !glass() ? { backgroundColor: "transparent" } : {
        backgroundColor: !glass() ? withAlpha(token("foreground"), SELECTED) : liquid() ? "transparent" : glassSelected(),
        borderColor: capsule() ? glassSelectedEdge() : "transparent",
        glassEffect: glass() && liquid() ? "regular interactive" : "none",
        backdropFilter: glass() && liquid() ? "blur(24px) saturate(1.6)" : undefined,
        glassTintColor: glass() && liquid() ? glassSelectedTint() : undefined,
      }}
    >
      <View class="flex-1 flex-row items-center gap-2" style={{ justifyContent: sidebarRail() ? "center" : "flex-start" }}>
        <View class="items-center justify-center" style={{ width: 22, height: 22 }}>
          <Image src={svgUri(lucide(page.icon))} style={{ width: bubble() ? 16 : rail() ? 17 : 15, height: bubble() ? 16 : rail() ? 17 : 15, tintColor: iconTint() }} />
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

let resizing: { x: number; width: number } | null = null;
let lastEdgeTap = 0;

export function sidebarResizeMove(pageX: number): void {
  if (resizing === null) return;
  const delta = sidebarOnLeft() ? pageX - resizing.x : resizing.x - pageX;
  setSidebarWidth(resizing.width + delta);
}

export function sidebarResizeEnd(): void {
  resizing = null;
}

export function Sidebar(): JSX.Element {
  const glass = useGlass();
  const onMaterial = () => hasWindowMaterial(glass());
  const rowGap = () => (sidebarRail() && glass() ? BUBBLE_GAP : ROW_GAP);
  const onLeft = () => sidebarOnLeft();
  const away = signal(0);
  const divided = () => !onMaterial() && !comfortable();
  return (
    <View
      testID="shell-sidebar"
      class="flex-col"
      style={{
        width: sidebarRail() ? RAIL_WIDTH : sidebarWidth(),
        backgroundColor: onMaterial() ? "transparent" : token("sidebar"),
        borderRightWidth: divided() && onLeft() ? 1 : 0,
        borderLeftWidth: divided() && !onLeft() ? 1 : 0,
        borderColor: token("border"),
      }}
    >
      <View class="flex-1">
        <View class="flex-1" style={{ maskImage: onMaterial() ? edgeMask("top", TITLE_BAR, away(), EDGE_FULL) : undefined }}>
          <View class="flex-1" style={{ maskImage: onMaterial() ? edgeMask("bottom", FOOTER, 1, EDGE_FULL) : undefined }}>
            <Scroll testID="sidebar-scroll" onScroll={(e) => away.set(Math.min(1, Math.max(0, e.offset.y / EASE_IN)))} class="flex-1">
              <View class="px-2" style={{ gap: rowGap(), paddingTop: TITLE_BAR, paddingBottom: FOOTER + 16 }}>
                {sidebarSections().map((section) => (
                  <View style={{ gap: rowGap(), paddingTop: section.titleKey === null ? 2 : 14 }}>
                    <If when={section.titleKey !== null && !sidebarRail()}>
                      {() => (
                        <Text
                          testID={`sidebar-section-${section.titleKey === null ? "" : section.titleKey.slice(section.titleKey.lastIndexOf(".") + 1)}`}
                          class="px-2.5 pb-1 text-[11px] font-medium"
                          style={{ color: token("muted-foreground") }}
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
          </View>
        </View>
        <ScrollEdge side="top" height={TITLE_BAR} full={EDGE_FULL} surface={onMaterial() ? null : token("sidebar")} shown={away() > 0} testID="sidebar-edge-top" />
        <ScrollEdge side="bottom" height={FOOTER} full={EDGE_FULL} surface={onMaterial() ? null : token("sidebar")} testID="sidebar-edge-bottom" />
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
        <If when={!sidebarRail()}>
          {() => (
            <View
              testID="sidebar-resize-handle"
              style={{
                position: "absolute",
                top: 0,
                bottom: 0,
                width: 5,
                right: onLeft() ? 0 : undefined,
                left: onLeft() ? undefined : 0,
                cursor: "col-resize",
              }}
              onPressDown={(e) => {
                const x = e.pagePosition?.x;
                if (x !== undefined) resizing = { x, width: sidebarWidth() };
              }}
              onPress={() => {
                const now = Date.now();
                if (now - lastEdgeTap < 300) {
                  resetSidebarWidth();
                  lastEdgeTap = 0;
                  return;
                }
                lastEdgeTap = now;
              }}
              onPanEnd={(e) => {
                if (resizing !== null && !e.cancelled) {
                  const delta = onLeft() ? e.translation.x : -e.translation.x;
                  setSidebarWidth(resizing.width + delta);
                }
                sidebarResizeEnd();
              }}
            />
          )}
        </If>
      </View>
    </View>
  );
}
