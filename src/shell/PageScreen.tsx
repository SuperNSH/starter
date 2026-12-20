import { Text, View, platform, safeArea, token, type JSX } from "nsh";
import { titleBar as titleBarArea } from "nsh/desktop";
import { NavPage } from "nsh/base";
import { t } from "nsh/i18n";
import { page as pageOf, tabs, title as routeTitle } from "../app/pages";
import { HOME, id as routeId, parent as routeParent, type Route } from "../app/routes";
import * as nav from "../store/nav";
import { sidebarOpen } from "../store/shell";
import { Button } from "../ui/Button";
import { GlassIconButton } from "../ui/GlassButton";
import { BACK, SEARCH, SIDEBAR } from "../ui/Icons";
import { useGlass } from "../ui/Glass";
import { PageTopRoom, pageTop, tabBarRoom } from "../ui/Layout";
import { ScrollEdge } from "../ui/ScrollEdge";
import { withAlpha } from "../ui/Tokens";
import { themedHeaderProps } from "../ui/Nav";
import { SoftEdges } from "starter-native";
import { TITLE_BAR, desktop, onIos } from "./host";
import { AccountMenu } from "./AccountMenu";
import { PageBoundary } from "./PageBoundary";
import { togglePalette } from "./Palette";
import { paneInset, sidebarOnLeft, toggleSidebarAnimated } from "./Pane";

const CONTENT_MAX = 1040;
const LEAD = 12;
const TRAIL = 12;
const HEADER_SHADE = 0.7;
const TAB_SHADE = 0.5;
const EDGE_FADE = 12;
const PHONE_EDGE = 24;
const ANDROID_EDGE = 40;
const PHONE_TAB_EDGE_MIN = 32;
const PHONE_BAR = 0.82;
const GENERIC_FAMILIES = ["system-ui", "sans-serif", "serif", "monospace", "ui-sans-serif", "-apple-system"];

function firstFamily(list: string): string | null {
  const first = (list.split(",")[0] ?? "").trim().replace(/^["']|["']$/g, "");
  return first !== "" && !GENERIC_FAMILIES.includes(first) ? first : null;
}

function headerLead(): number {
  if (desktop() && sidebarOpen() && sidebarOnLeft()) return LEAD;
  return Math.max(titleBarArea().left + LEAD - (desktop() ? paneInset() : 0), LEAD);
}

function headerButton(svg: string, label: string, onPress: () => void): JSX.Element {
  return <GlassIconButton svg={svg} name={label} onPress={onPress} />;
}

function PageHeader(props: { route: Route; inPage: boolean; floating?: boolean; frosted?: boolean }): JSX.Element {
  const lead = () => headerLead();
  return (
    <View
      testID="page-header"
      class="flex-row items-center gap-1"
      style={{
        position: props.floating ? "absolute" : "relative",
        top: 0,
        left: 0,
        right: 0,
        paddingTop: props.inPage ? "env(safe-area-inset-top)" : 0,
        height: props.inPage ? TITLE_BAR + safeArea().top : TITLE_BAR,
        paddingLeft: lead(),
        paddingRight: TRAIL,
        borderBottomWidth: props.floating ? 0 : 1,
        borderColor: token("border"),
        backgroundColor: props.frosted ? withAlpha(token("background"), PHONE_BAR) : props.floating ? "transparent" : token("background"),
        backdropFilter: props.frosted ? "blur(20px) saturate(1.4)" : undefined,
      }}
      desktop={{ windowDrag: true }}
    >
      <If when={desktop() && !sidebarOpen()}>
        {() => headerButton(SIDEBAR, t("shell.sidebar.show"), toggleSidebarAnimated)}
      </If>
      <If when={props.route !== HOME}>{() => headerButton(BACK, t("shell.header.back"), nav.pop)}</If>
      <Text class="flex-1 px-1 text-[13px] font-semibold" style={{ color: token("foreground"), numberOfLines: 1 }}>
        {routeTitle(props.route)}
      </Text>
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
  const ownStack = page.frame === "ownStack";
  const pushed = routeParent(route) !== null;
  const inTabs = phone && tabs().includes(route);
  const fixed = phone && page.frame === "fixed";
  const topFade = ios && phone && !ownStack && onIos();
  const action = phone && ios && page.action ? page.action : null;
  const id = routeId(route) ?? undefined;
  const content = page.content;
  // The system header takes the page's top on iOS and Android; a wide window takes the shell's own header instead.
  // Legacy drew the shell's own header on every phone page except the own-stack ones; the system header draws no title here.
  const ownHeader = () => (systemHeader && desktop()) || (phone && !ownStack);
  const glass = useGlass();
  const compact = () => !desktop();
  const bare = () => compact() && route === HOME;
  const phoneTopEdge = () => (platform.os !== "android" ? PHONE_EDGE : bare() ? safeArea().top + ANDROID_EDGE : ANDROID_EDGE);
  const floats = () => page.frame === "scrolls" && glass();
  const room = () => (bare() ? safeArea().top : ownHeader() ? TITLE_BAR + safeArea().top : TITLE_BAR);
  // UIKit's scroll views already inset their content by the safe area.
  const scrollRoom = () => (ios && ownHeader() ? room() - safeArea().top : room());
  const floatRoom = () => (floats() ? scrollRoom() : 0);
  const tabEdge = () => phone && !pushed && !fixed && glass();
  return (
    <NavPage
      {...themedHeaderProps()}
      title={routeTitle(route)}
      hidesBottomBarWhenPushed={pushed}
      headerBackVisible={inTabs ? false : undefined}
      popOnSwipe={inTabs ? false : undefined}
      headerVisible={floats() || ownHeader() || (phone && ownStack) ? false : undefined}
      header={floats() || systemHeader || ownHeader() ? undefined : <PageHeader route={route} inPage={false} />}
      headerRight={
        action === null ? undefined : (
          <View testID={action.testId}>
            <Button onPress={action.run}>{t(action.labelKey)}</Button>
          </View>
        )
      }
      ios={{ headerRightSymbol: action === null ? undefined : action.symbol }}
      style={{ backgroundColor: token("background") }}
    >
      <View class="flex-1 flex-col">
        <If when={ownHeader() && !floats()}>
          {() => (bare() ? <View style={{ height: safeArea().top }} /> : <PageHeader route={route} inPage />)}
        </If>
        <View
          class="flex-1 items-center"
          style={[
            fixed ? { paddingTop: "env(safe-area-inset-top)", paddingBottom: tabBarRoom() + safeArea().bottom } : null,
            { backgroundColor: token("background") },
          ]}
        >
          <View class="flex-1 w-full" style={{ maxWidth: CONTENT_MAX }}>
            <PageTopRoom.Provider value={floatRoom}>
              <PageBoundary>
                {content.kind === "plain" ? (
                  <content.component id={id} />
                ) : id === undefined ? (
                  <View />
                ) : (
                  <content.component id={id} />
                )}
              </PageBoundary>
            </PageTopRoom.Provider>
          </View>
          <If when={topFade}>{() => <SoftEdges font={firstFamily(token("font-sans"))} />}</If>
          <If when={topFade && !fixed && !pushed}>{() => <SoftEdges edge="bottom" height={tabBarRoom() + safeArea().bottom} />}</If>
        </View>
        <If when={tabEdge()}>
          {() => (
            <ScrollEdge
              side="bottom"
              height={Math.max(PHONE_TAB_EDGE_MIN, (tabBarRoom() + safeArea().bottom) / 2)}
              solid={0}
              shade={TAB_SHADE}
              testID="page-edge-bottom"
            />
          )}
        </If>
        <If when={floats()}>
          {() => (
            compact() ? (
              <ScrollEdge
                side="top"
                offset={bare() ? 0 : room()}
                height={phoneTopEdge()}
                solid={platform.os === "android" && bare() ? safeArea().top : 0}
                shade={HEADER_SHADE}
                testID="page-edge-top"
              />
            ) : (
              <ScrollEdge side="top" height={room() + pageTop()} solid={room() - EDGE_FADE} shade={HEADER_SHADE} testID="page-edge-top" />
            )
          )}
        </If>
        <If when={floats() && !bare()}>{() => <PageHeader route={route} inPage={ownHeader()} floating frosted={compact()} />}</If>
      </View>
    </NavPage>
  );
}
