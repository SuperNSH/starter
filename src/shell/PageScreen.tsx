import { View, colorScheme, platform, safeArea, token, type JSX, signal } from "nsh";
import { titleBar as titleBarArea } from "nsh/desktop";
import { NavPage } from "nsh/base";
import { t } from "nsh/i18n";
import { page as pageOf, tabs, title as routeTitle } from "../app/pages";
import { HOME, id as routeId, parent as routeParent, type Route } from "../app/routes";
import * as nav from "../store/nav";
import { sidebarOpen } from "../store/shell";
import { Button } from "../ui/Button";
import { useGlass } from "../ui/Glass";
import { GlassIconButton, glassSide } from "../ui/GlassButton";
import { BACK, SEARCH, SIDEBAR } from "../ui/Icons";
import { PageScrolled, PageTopRoom, STATUS_BAR, tabBarRoom } from "../ui/Layout";
import { ScrollEdge, solidEdge, useSoftEdge } from "../ui/ScrollEdge";
import { HeaderTitle } from "../ui/Text";
import { PlainEdges } from "starter-native";
import { TITLE_BAR, desktop, onIos } from "./host";
import { AccountMenu } from "./AccountMenu";
import { PageBoundary } from "./PageBoundary";
import { togglePalette } from "./Palette";
import { headerInset, paneInset, sidebarOnLeft, toggleSidebarAnimated } from "./Pane";
import * as design from "../ui/Design";
import { windowButtonsRoom } from "../ui/WindowButtons";

export const STATUS_SHADE: number = design.scrollEdge.statusShade;
export const STATUS_FULL: number = design.scrollEdge.statusFull;

export function phoneHeaderFade(statusBar: number): { height: number; full: number } {
  const height = statusBar + design.height.bar + design.space.lg;
  return { height, full: (statusBar * design.scrollEdge.statusBarFull) / height };
}

function bareOverhang(): number {
  return (glassSide() - design.sized(design.icon.control)) / 2;
}

function headerLead(bareButton: boolean): number {
  const flush = bareButton && !platform.desktop;
  const margin = design.sized(design.space.page) - (bareButton ? bareOverhang() : 0);
  const content = (flush ? 0 : margin) + safeArea().left;
  if (desktop() && sidebarOpen() && sidebarOnLeft()) return content;
  const edge = flush ? 0 : design.sized(design.space.side);
  return Math.max(titleBarArea().left + edge - (desktop() ? paneInset() : 0), content);
}

export function headerBar(): number {
  return platform.desktop ? TITLE_BAR : design.height.bar;
}

export function trailFor(controls: number, inset: number): number {
  return Math.max(controls + design.space.md - inset, design.sized(design.space.page));
}

function headerTrail(hasAction: boolean, bareButton: boolean): number {
  if (hasAction && !platform.desktop) return titleBarArea().right;
  const controls = windowButtonsRoom(TITLE_BAR, headerInset());
  const trail = trailFor(controls, desktop() ? paneInset() : 0);
  return bareButton && platform.desktop && controls === 0 ? trail - bareOverhang() : trail;
}

function headerButton(svg: string, label: string, onPress: () => void): JSX.Element {
  return <GlassIconButton svg={svg} name={label} onPress={onPress} />;
}

function HeaderAction(props: { action: NonNullable<ReturnType<typeof pageOf>["action"]> }): JSX.Element {
  return (
    <Button testID={props.action.testId} variant="ghost" size="small" onPress={props.action.run}>
      {t(props.action.labelKey)}
    </Button>
  );
}

function PageHeader(props: { route: Route; inPage: boolean }): JSX.Element {
  const glass = useGlass();
  const leading = () => props.route !== HOME || (desktop() && !sidebarOpen());
  const lead = () => headerLead(!glass() && leading());
  const action = pageOf(props.route).action;
  return (
    <View
      testID="page-header"
      class="flex-row items-center gap-1"
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        paddingTop: props.inPage ? "env(safe-area-inset-top)" : 0,
        height: props.inPage ? headerBar() + safeArea().top : headerBar(),
        paddingLeft: lead(),
        paddingRight: headerTrail(action !== undefined, !glass()),
        backgroundColor: "transparent",
      }}
      desktop={{ windowDrag: true }}
    >
      <If when={desktop() && !sidebarOpen()}>
        {() => headerButton(SIDEBAR, t("shell.sidebar.show"), toggleSidebarAnimated)}
      </If>
      <If when={props.route !== HOME}>{() => headerButton(BACK, t("shell.header.back"), nav.pop)}</If>
      <HeaderTitle class={leading() ? "flex-1 px-1" : "flex-1"} numberOfLines={1}>
        {routeTitle(props.route)}
      </HeaderTitle>
      {action ? <HeaderAction action={action} /> : null}
      <If when={platform.desktop}>{() => headerButton(SEARCH, t("shell.header.commands"), togglePalette)}</If>
      <If when={desktop()}>{() => <AccountMenu />}</If>
    </View>
  );
}

export function PageScreen(props: { route: Route }): JSX.Element {
  const route = props.route;
  const page = pageOf(route);
  const phone = !platform.desktop;
  const ios = platform.os === "ios";
  const systemHeader = ios || platform.os === "android";
  const pushed = routeParent(route) !== null;
  const inTabs = phone && tabs().includes(route);
  const id = routeId(route) ?? undefined;
  const content = page.content;
  const ownHeader = () => phone || (systemHeader && desktop());
  const away = signal(false);
  const soft = useSoftEdge();
  const compact = () => !desktop();
  const bare = () => phone && compact() && route === HOME;
  const room = () => (bare() ? safeArea().top : ownHeader() ? headerBar() + safeArea().top : headerBar());
  const tabEdge = () => phone && !pushed && compact();
  const headEdge = () => {
    if (!soft()) return solidEdge(room(), design.space.lg);
    if (!compact()) return { height: room(), full: 0 };
    if (bare()) return { height: Math.max(design.scrollEdge.bareMin, room() * design.scrollEdge.bareRatio), full: 0 };
    return phoneHeaderFade(safeArea().top);
  };
  const footEdge = () => {
    const bar = STATUS_BAR + safeArea().bottom;
    return soft() ? { height: bar, full: STATUS_FULL } : solidEdge(bar, design.space.sm);
  };
  return (
    <NavPage
      title={routeTitle(route)}
      hidesBottomBarWhenPushed={pushed}
      headerBackVisible={inTabs ? false : undefined}
      popOnSwipe={inTabs ? false : undefined}
      headerVisible={false}
      animation={page.animation}
      style={{ backgroundColor: token("background") }}
    >
      <View class="flex-1 flex-col">
        <View
          class="flex-1"
          style={{ backgroundColor: token("background") }}
        >
          <PageTopRoom.Provider value={room}>
            <PageScrolled.Provider value={(next) => away.set(next)}>
              <PageBoundary>
                {content.kind === "plain" ? (
                  <content.component id={id} />
                ) : id === undefined ? (
                  <View />
                ) : (
                  <content.component id={id} />
                )}
              </PageBoundary>
            </PageScrolled.Provider>
          </PageTopRoom.Provider>
          <If when={ios && onIos()}>{() => <PlainEdges />}</If>
        </View>
        <If when={!compact()}>
          {() => <ScrollEdge side="bottom" height={footEdge().height} full={footEdge().full} shade={STATUS_SHADE} testID="page-edge-foot" />}
        </If>
        <If when={tabEdge()}>
          {() => (
            <ScrollEdge
              side="bottom"
              height={Math.max(design.height.strip, (tabBarRoom() + safeArea().bottom) / 2)}
              shade={design.scrollEdge.tabShade}
              testID="page-edge-bottom"
            />
          )}
        </If>
        <If
          when={compact()}
          else={<ScrollEdge side="top" height={headEdge().height} full={headEdge().full} shade={design.scrollEdge.desktopShade} shown={away()} testID="page-edge-top" />}
        >
          {() => (
            <ScrollEdge side="top" height={headEdge().height} shade={colorScheme() === "dark" ? design.scrollEdge.shade : design.scrollEdge.phoneShadeLight} full={headEdge().full} shown={away()} testID="page-edge-top" />
          )}
        </If>
        <If when={!bare()}>{() => <PageHeader route={route} inPage={ownHeader()} />}</If>
      </View>
    </NavPage>
  );
}
