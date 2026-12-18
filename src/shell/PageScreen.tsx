import { Text, View, platform, safeArea, token, type JSX } from "nsh";
import { titleBar as titleBarArea } from "nsh/desktop";
import { NavPage } from "nsh/base";
import { t } from "nsh/i18n";
import { page as pageOf, tabs, title as routeTitle } from "../app/pages";
import { HOME, id as routeId, parent as routeParent, type Route } from "../app/routes";
import * as nav from "../store/nav";
import { sidebarOpen, toggleSidebar } from "../store/shell";
import { Button, IconSvgButton } from "../ui/Button";
import { BACK, SEARCH, SIDEBAR } from "../ui/Icons";
import { tabBarRoom } from "../ui/Layout";
import { themedHeaderProps } from "../ui/Nav";
import { NativeIconButton, SoftEdges } from "starter-native";
import { TITLE_BAR, desktop, onIos, onMacos } from "./host";
import { AccountMenu } from "./AccountMenu";
import { PageBoundary } from "./PageBoundary";
import { togglePalette } from "./Palette";
import { paneInset, sidebarOnLeft } from "./Pane";

const CONTENT_MAX = 1040;
const LEAD = 12;
const TRAIL = 12;
const GENERIC_FAMILIES = ["system-ui", "sans-serif", "serif", "monospace", "ui-sans-serif", "-apple-system"];

function firstFamily(list: string): string | null {
  const first = (list.split(",")[0] ?? "").trim().replace(/^["']|["']$/g, "");
  return first !== "" && !GENERIC_FAMILIES.includes(first) ? first : null;
}

function headerLead(): number {
  if (desktop() && sidebarOpen() && sidebarOnLeft()) return LEAD;
  return Math.max(titleBarArea().left + LEAD - (desktop() ? paneInset() : 0), LEAD);
}

function headerButton(symbol: string, svg: string, label: string, onPress: () => void): JSX.Element {
  if (onMacos() || onIos()) {
    return <NativeIconButton symbol={symbol} text={label} onPress={onPress} />;
  }
  return <IconSvgButton svg={svg} name={label} onPress={onPress} />;
}

function PageHeader(props: { route: Route; inPage: boolean }): JSX.Element {
  const lead = () => headerLead();
  return (
    <View
      testID="page-header"
      class="flex-row items-center gap-1"
      style={{
        paddingTop: props.inPage ? "env(safe-area-inset-top)" : 0,
        height: props.inPage ? TITLE_BAR + safeArea().top : TITLE_BAR,
        paddingLeft: lead(),
        paddingRight: TRAIL,
        borderBottomWidth: 1,
        borderColor: token("border"),
        backgroundColor: token("background"),
      }}
      desktop={{ windowDrag: true }}
    >
      <If when={desktop() && !sidebarOpen()}>
        {() => headerButton("sidebar.left", SIDEBAR, t("shell.sidebar.show"), toggleSidebar)}
      </If>
      <If when={props.route !== HOME}>{() => headerButton("chevron.left", BACK, t("shell.header.back"), nav.pop)}</If>
      <Text class="flex-1 px-1 text-[13px] font-semibold" style={{ color: token("foreground"), numberOfLines: 1 }}>
        {routeTitle(props.route)}
      </Text>
      <If when={platform.desktop}>{() => headerButton("magnifyingglass", SEARCH, t("shell.header.commands"), togglePalette)}</If>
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
  return (
    <NavPage
      {...themedHeaderProps()}
      title={routeTitle(route)}
      hidesBottomBarWhenPushed={pushed}
      headerBackVisible={inTabs ? false : undefined}
      popOnSwipe={inTabs ? false : undefined}
      headerVisible={ownHeader() || (phone && ownStack) ? false : undefined}
      header={systemHeader || ownHeader() ? undefined : <PageHeader route={route} inPage={false} />}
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
        <If when={ownHeader()}>{() => <PageHeader route={route} inPage />}</If>
        <View
          class="flex-1 items-center"
          style={[
            fixed ? { paddingTop: "env(safe-area-inset-top)", paddingBottom: tabBarRoom() + safeArea().bottom } : null,
            { backgroundColor: token("background") },
          ]}
        >
          <View class="flex-1 w-full" style={{ maxWidth: CONTENT_MAX }}>
            <PageBoundary>
              {content.kind === "plain" ? (
                <content.component id={id} />
              ) : id === undefined ? (
                <View />
              ) : (
                <content.component id={id} />
              )}
            </PageBoundary>
          </View>
          <If when={topFade}>{() => <SoftEdges font={firstFamily(token("font-sans"))} />}</If>
          <If when={topFade && !fixed && !pushed}>{() => <SoftEdges edge="bottom" height={tabBarRoom() + safeArea().bottom} />}</If>
        </View>
      </View>
    </NavPage>
  );
}
