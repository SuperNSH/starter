import { Image, Scroll, Text, View, computed, platform, token, type Accessor, type JSX, signal } from "nsh";
import { t } from "nsh/i18n";
import { page as pageOf, pageTitle, sidebar, sidebarSections } from "../app/pages";
import type { Route } from "../app/routes";
import * as nav from "../store/nav";
import { resetSidebarWidth, setSidebarWidth, sidebarRail, sidebarWidth, toggleRail } from "../store/shell";
import { currentIn } from "./Current";
import { togglePalette } from "./Palette";
import { Button } from "../ui/Button";
import { GlassIconButton, glassPress, glassSide, glassSurface } from "../ui/GlassButton";
import { edgeMask, ScrollEdge } from "../ui/ScrollEdge";
import { showSettings } from "./SettingsWindow";
import { blurs, hasWindowMaterial, liquidGlass, shaderGlass, useGlass, useMaterial } from "../ui/Glass";
import { COMMAND, GEAR, SIDEBAR, lucide, svgUri } from "../ui/Icons";
import { glassHover, glassSelected, glassSelectedEdge, glassSelectedTint, withAlpha } from "../ui/Tokens";
import * as design from "../ui/Design";
import { TITLE_BAR } from "./host";
import { animated, comfortable, motion, sidebarOnLeft } from "./Pane";
import { LiquidGlass } from "../ui/LiquidGlass";
import { Label } from "../ui/Text";

export const EDGE_FULL: number = 0;

function hoverFill(glass: Accessor<boolean>): string {
  return glass() ? glassHover() : withAlpha(token("foreground"), design.alpha.hover);
}

function sidebarToolButton(svg: string, label: string, onPress: () => void, testID?: string): JSX.Element {
  return <GlassIconButton testID={testID} svg={svg} name={label} onPress={onPress} />;
}

function RailToggle(): JSX.Element {
  const label = () => (sidebarRail() ? t("shell.sidebar.expand") : t("shell.sidebar.collapse"));
  return <GlassIconButton testID="sidebar-rail-toggle" svg={SIDEBAR} name={label()} onPress={() => animated(toggleRail)} />;
}

function SidebarRow(props: { route: Route; current: Accessor<Route>; glass: Accessor<boolean> }): JSX.Element {
  const { route, glass } = props;
  const page = pageOf(route);
  const liquid = () => liquidGlass();
  const capsule = () => glass() && !liquidGlass();
  const active = () => props.current() === route;
  const rail = () => sidebarRail();
  const bubble = () => rail() && glass();
  const shaped = () => glass() && shaderGlass() && !rail() && active();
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
        height: design.sidebar.row,
        minHeight: design.sidebar.row,
        paddingHorizontal: sidebarRail() ? 0 : design.space.sm,
        justifyContent: sidebarRail() ? "center" : "flex-start",
        borderRadius: glass() ? design.sidebar.row / 2 : design.radius.control,
        borderWidth: capsule() ? design.border.hairline : 0,
        borderColor: "transparent",
        transitionProperty: "background-color, border-color, color",
        transitionDuration: motion("fast"),
      }, bubble() ? { ...glassSurface(true, "regular", null), width: glassSide(), height: glassSide(), minHeight: glassSide(), borderRadius: glassSide() / 2, alignSelf: "center" } : {}]}
      activeStyle={bubble() ? glassPress() : undefined}
      hoverStyle={rail() ? { opacity: design.opacity.hover } : { backgroundColor: hoverFill(glass) }}
      focusVisibleStyle={{ outlineWidth: design.focus.width, outlineOffset: design.focus.inset, outlineColor: token("ring") }}
      selectedStyle={rail() && !glass() ? { backgroundColor: "transparent" } : {
        backgroundColor: !glass() ? withAlpha(token("foreground"), design.alpha.light) : liquid() || shaped() ? "transparent" : glassSelected(),
        borderColor: capsule() && !shaped() ? glassSelectedEdge() : "transparent",
        glassEffect: glass() && liquid() ? "regular interactive" : "none",
        backdropFilter: glass() && liquid() ? design.blurFilter(design.blur.mobile) : undefined,
        glassTintColor: glass() && liquid() ? glassSelectedTint() : undefined,
      }}
    >
      <If when={shaped() || bubble()}>
        <LiquidGlass inPage radius={bubble() ? glassSide() / 2 : design.sidebar.row / 2} />
      </If>
      <View class="flex-1 flex-row items-center gap-2" style={{ justifyContent: sidebarRail() ? "center" : "flex-start" }}>
        <View class="items-center justify-center" style={{ width: design.sidebar.iconBox, height: design.sidebar.iconBox }}>
          <Image src={svgUri(lucide(page.icon))} style={{ width: design.icon.medium, height: design.icon.medium, tintColor: iconTint() }} />
        </View>
        <If when={!sidebarRail()}>
          {() => (
            <Text
              class="flex-1"
              style={{
                fontSize: design.font.body,
                color: textTint(),
                fontWeight: design.weight.medium,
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
  const material = useMaterial();
  const onMaterial = () => hasWindowMaterial(material());
  const rowGap = () => (sidebarRail() && glass() ? design.sidebar.bubbleGap : design.space.tight);
  const onLeft = () => sidebarOnLeft();
  const away = signal(0);
  const current = computed(() => currentIn(sidebar()));
  const divided = () => !onMaterial() && !comfortable();
  const edgeBlurs = () => blurs(material()) && platform.os !== "windows" && platform.os !== "linux";
  const edgeFull = () => (edgeBlurs() ? EDGE_FULL : design.sidebar.edgeFullUnblurred);
  const edgeDepth = () => (edgeBlurs() ? undefined : 1);
  return (
    <View
      testID="shell-sidebar"
      class="flex-col"
      style={{
        width: sidebarRail() ? design.sidebar.rail : sidebarWidth(),
        backgroundColor: onMaterial() ? "transparent" : token("sidebar"),
        borderRightWidth: divided() && onLeft() ? design.border.hairline : 0,
        borderLeftWidth: divided() && !onLeft() ? design.border.hairline : 0,
        borderColor: token("border"),
      }}
    >
      <View class="flex-1">
        <View class="flex-1" style={{ maskImage: onMaterial() ? edgeMask("top", TITLE_BAR, away(), edgeFull(), edgeDepth()) : undefined }}>
          <View class="flex-1" style={{ maskImage: onMaterial() ? edgeMask("bottom", design.height.bar, 1, edgeFull(), edgeDepth()) : undefined }}>
            <Scroll testID="sidebar-scroll" onScroll={(e) => away.set(Math.min(1, Math.max(0, e.offset.y / design.space.xl)))} class="flex-1">
              <View class="px-2" style={{ gap: rowGap(), paddingTop: TITLE_BAR, paddingBottom: design.height.bar }}>
                {sidebarSections().map((section) => (
                  <View style={{ gap: rowGap(), paddingTop: section.titleKey === null ? design.space.tight : design.space.lg }}>
                    <If when={section.titleKey !== null && !sidebarRail()}>
                      {() => (
                        <Label
                          testID={`sidebar-section-${section.titleKey === null ? "" : section.titleKey.slice(section.titleKey.lastIndexOf(".") + 1)}`}
                          class="px-2 pb-1"
                          style={{ color: token("muted-foreground") }}
                        >
                          {section.titleKey === null ? "" : t(section.titleKey)}
                        </Label>
                      )}
                    </If>
                    {section.routes.map((route) => (
                      <SidebarRow route={route} current={current} glass={glass} />
                    ))}
                  </View>
                ))}
              </View>
            </Scroll>
          </View>
        </View>
        <ScrollEdge side="bottom" height={design.height.bar} full={edgeFull()} surface={onMaterial() ? null : token("sidebar")} testID="sidebar-edge-bottom" />
        <ScrollEdge side="top" height={TITLE_BAR} full={edgeFull()} surface={onMaterial() ? null : token("sidebar")} shown={away() > 0} testID="sidebar-edge-top" />
        <View
          class="flex-row items-center"
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: TITLE_BAR,
            paddingHorizontal: design.space.sm,
            justifyContent: sidebarRail() ? "center" : "flex-end",
            gap: design.space.xs,
          }}
          desktop={{ windowDrag: true }}
        >
          <If when={!sidebarRail()}>
            {() => (
              <View class="flex-row items-center" style={{ gap: design.space.xs }}>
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
            height: design.height.bar,
            pointerEvents: "box-none",
            paddingHorizontal: design.space.sm,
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
                width: design.space.xs,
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
                if (now - lastEdgeTap < design.sidebar.doubleTapMs) {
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
