import { View, cleanup, linkedSignal, platform, token, type JSX } from "nsh";
import { NavStack } from "nsh/base";
import { page as pageOf, pageTitle, tabs } from "../app/pages";
import { parent as routeParent } from "../app/routes";
import * as appearance from "../store/appearance";
import * as nav from "../store/nav";
import { sidebarOpen } from "../store/shell";
import { ShellRoot, hasWindowMaterial, nativeGlass, useGlass } from "../ui/Glass";
import { lucide } from "../ui/Icons";
import { paneEdge } from "../ui/Tokens";
import { MobileTabBar, ThemedTabBar, tabItem } from "../ui/TabBar";
import { ToastHost } from "../ui/Toast";
import { CommandBarBridge } from "./CommandBar";
import { installChrome } from "./Chrome";
import { desktop } from "./host";
import { ErrorBanner } from "./ErrorBanner";
import { ExitPrompt } from "./ExitPrompt";
import { PaletteDialog, dispatch } from "./Palette";
import { PageScreen } from "./PageScreen";
import { SettingsWindow, settingsInWindow } from "./SettingsWindow";
import { Sidebar, sidebarResizeEnd, sidebarResizeMove } from "./Sidebar";
import { StatusBar } from "./StatusBar";
import { comfortable, motion, paneInset, paneRadius, sidebarOnLeft } from "./Pane";

function PageStack(): JSX.Element {
  return (
    <NavStack state={nav.stackState()} onChange={(event) => nav.changed(event.routes)} class="flex-1">
      {(route) => <PageScreen route={route} />}
    </NavStack>
  );
}

function DesktopShell(): JSX.Element {
  installChrome();
  const glass = useGlass();
  const edge = () => (hasWindowMaterial(glass()) ? paneEdge() : token("border"));
  return (
    <View
      class="flex-1 flex-row"
      style={{ backgroundColor: hasWindowMaterial(glass()) ? "transparent" : token("sidebar") }}
      onMouseMove={(e) => sidebarResizeMove(e.pagePosition.x)}
      onMouseUp={sidebarResizeEnd}
    >
      <If when={sidebarOpen() && sidebarOnLeft()}>{() => <Sidebar />}</If>
      <View
        testID="shell-pane"
        class="flex-1 flex-col overflow-hidden"
        style={{
          margin: paneInset(),
          borderRadius: paneRadius(),
          borderWidth: comfortable() ? 1 : 0,
          borderColor: comfortable() ? edge() : "transparent",
          backgroundColor: comfortable() ? token("background") : "transparent",
        }}
      >
        <PageStack />
        <StatusBar />
      </View>
      <If when={sidebarOpen() && !sidebarOnLeft()}>{() => <Sidebar />}</If>
    </View>
  );
}

function PhoneShell(): JSX.Element {
  const routes = tabs();
  const none = routes.length;
  const selected = linkedSignal(() => {
    const at = routes.indexOf(nav.current());
    return at < 0 ? none : at;
  });
  nav.setPushesChildren(true);
  cleanup(() => nav.setPushesChildren(false));
  const openTab = (index: number) => {
    const route = routes[index];
    if (route !== undefined && route !== nav.current()) nav.open(route);
  };
  const glass = useGlass();
  const systemBar = () => platform.os === "ios" && glass() && nativeGlass();
  const labels = routes.map((route) => ({ page: pageOf(route), title: pageTitle(pageOf(route)) }));
  const pushed = () => routeParent(nav.current()) !== null;
  return (
    <View class="flex-1 flex-col">
      <PageStack />
      <View
        class="absolute left-0 right-0 bottom-0"
        style={{
          opacity: pushed() ? 0 : 1,
          transform: pushed() ? "translateY(100%)" : "none",
          transitionProperty: "opacity, transform",
          transitionDuration: motion("normal"),
          pointerEvents: pushed() ? "none" : "auto",
        }}
      >
        <If
          when={!systemBar()}
          else={<MobileTabBar items={labels.map(({ page, title }) => tabItem(title, page.symbol))} selected={selected} onChange={openTab} />}
        >
          {() => (
            <ThemedTabBar
              testID="shell-tabbar"
              tabs={labels.map(({ page, title }) => ({ label: title, svg: lucide(page.icon), testId: `tab-${page.key}` }))}
              selected={selected}
              onChange={openTab}
            />
          )}
        </If>
      </View>
    </View>
  );
}

// store's glassOn() reads untracked, so the shell follows the style through this tracked accessor.
export function Shell(): JSX.Element {
  return (
    <ShellRoot glass={() => appearance.interfaceStyle() === appearance.GLASS && appearance.offersGlass()} tint={() => appearance.tintWithTheme()} testID="shell-root" class="flex-1 text-foreground">
      <If when={desktop()} else={<PhoneShell />}>
        {() => <DesktopShell />}
      </If>
      <PaletteDialog />
      <If when={settingsInWindow()}>{() => <SettingsWindow />}</If>
      <CommandBarBridge onRun={dispatch} />
      <ExitPrompt />
      <ToastHost />
      <ErrorBanner />
    </ShellRoot>
  );
}
