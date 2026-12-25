import { View, linkedSignal, platform, token, type JSX } from "nsh";
import { NavStack } from "nsh/base";
import { page as pageOf, pageTitle, tabs } from "../app/pages";
import { parent as routeParent } from "../app/routes";
import * as appearance from "../store/appearance";
import * as nav from "../store/nav";
import { closeWelcome, sidebarOpen, welcomeOpen } from "../store/shell";
import { ConfirmHost } from "../ui/Alert";
import { ShellRoot, hasWindowMaterial, nativeGlass, useGlass, useMaterial } from "../ui/Glass";
import { lucide } from "../ui/Icons";
import * as design from "../ui/Design";
import { paneEdge } from "../ui/Tokens";
import { MobileTabBar, ThemedTabBar, systemTabIcon, tabItem } from "../ui/TabBar";
import { ToastHost } from "../ui/Toast";
import { WindowButtons } from "../ui/WindowButtons";
import { CommandBarBridge } from "./CommandBar";
import { installChrome } from "./Chrome";
import { currentIn } from "./Current";
import { TITLE_BAR, desktop } from "./host";
import { ErrorBanner } from "./ErrorBanner";
import { ExitPrompt } from "./ExitPrompt";
import { FirstRunPage } from "./FirstRun";
import { PaletteDialog, dispatch } from "./Palette";
import { PageScreen } from "./PageScreen";
import { SettingsHost } from "./SettingsWindow";
import { Sidebar, sidebarResizeEnd, sidebarResizeMove } from "./Sidebar";
import { StatusBar } from "./StatusBar";
import { comfortable, headerInset, motion, paneInset, paneRadius, sidebarOnLeft } from "./Pane";

function PageStack(): JSX.Element {
  return (
    <NavStack state={nav.stackState()} onChange={(event) => nav.changed(event.routes)} class="flex-1">
      {(route) => <PageScreen route={route} />}
    </NavStack>
  );
}

function DesktopShell(): JSX.Element {
  installChrome();
  const material = useMaterial();
  const edge = () => (hasWindowMaterial(material()) ? paneEdge() : token("border"));
  return (
    <View
      class="flex-1 flex-row"
      style={{ backgroundColor: hasWindowMaterial(material()) ? "transparent" : token("sidebar") }}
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
          borderWidth: comfortable() ? design.border.hairline : 0,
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
  const selected = linkedSignal(() => routes.indexOf(currentIn(routes)));
  const openTab = (index: number) => {
    const route = routes[index];
    if (route !== undefined && route !== nav.current()) nav.open(route);
  };
  const glass = useGlass();
  const systemBar = () => platform.os === "ios" && glass() && nativeGlass();
  const labels = routes.map((route) => ({ page: pageOf(route), title: pageTitle(pageOf(route)) }));
  const pushed = () => routeParent(nav.current()) !== null || nav.current() === "settings";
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
          else={<MobileTabBar items={labels.map(({ page, title }) => tabItem(title, systemTabIcon(page.icon)))} selected={selected} onChange={openTab} />}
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

export function Shell(): JSX.Element {
  return (
    <ShellRoot material={appearance.material} pace={appearance.motionMs} tint={() => appearance.tintWithTheme()} testID="shell-root" class="flex-1 text-foreground">
      <If when={desktop()} else={<PhoneShell />}>
        {() => <DesktopShell />}
      </If>
      <If when={welcomeOpen()}>
        {() => (
          <View class="absolute left-0 right-0 top-0 bottom-0">
            <FirstRunPage onComplete={closeWelcome} />
          </View>
        )}
      </If>
      <WindowButtons bar={TITLE_BAR} inset={headerInset()} />
      <PaletteDialog />
      <SettingsHost />
      <CommandBarBridge onRun={dispatch} />
      <ExitPrompt />
      <ToastHost />
      <ConfirmHost />
      <ErrorBanner />
    </ShellRoot>
  );
}
