import { colorScheme, Image, platform, safeArea, split, Text, token, View } from "nsh";
import { LiquidGlass } from "./LiquidGlass";
// why: the web's nsh/mobile has no Icon export, so importing it by name stops the page from loading.
import * as mobile from "nsh/mobile";
import type { TabBarItem } from "nsh/mobile";
import type { ImageStyle, JSX, Signal, ViewProps, ViewStyle } from "nsh";
import { frost, nativeGlass, shaderGlass, specularOverlaySheen, useGlass } from "./Glass";
import { focusRing } from "./GlassButton";
import { lucide, svgUri } from "./Icons";
import { classes } from "./Style";
import { backdrop, withAlpha } from "./Tokens";
import * as design from "./Design";

// why: NSH's iOS TabBar fits an SVG icon into a 24 pt slot, whatever size the SVG declares.
const SYSTEM_SLOT = 24;
const LUCIDE_GRID = 24;
const SYSTEM_INSET = (LUCIDE_GRID * (SYSTEM_SLOT / design.icon.themedTab - 1)) / 2;

export function tabItem(title: string, icon?: TabBarItem["icon"]): TabBarItem {
  return icon === undefined || icon === null ? { title } : { title, icon };
}

export function systemTabIcon(body: string): JSX.Element {
  return <mobile.Icon svg={lucide(body, SYSTEM_INSET)} />;
}

export interface MobileTabBarProps {
  items: TabBarItem[];
  selected: Signal<number>;
  onChange?: (index: number) => void;
}

export function MobileTabBar(props: MobileTabBarProps): JSX.Element {
  return (
    <mobile.TabBar
      items={props.items}
      selectedIndex={props.selected()}
      onChange={(e) => {
        props.selected.set(e.index);
        props.onChange?.(e.index);
      }}
    />
  );
}

export interface ThemedTab {
  label: string;
  svg: string;
  testId: string;
}

export interface ThemedTabBarProps extends ViewProps {
  tabs: ThemedTab[];
  selected: Signal<number>;
  onChange?: (index: number) => void;
}

const THEMED_OWN = ["tabs", "selected", "onChange", "children"] as const;

function barSurface(glass: boolean, real: boolean, dark: boolean): ViewStyle {
  if (!dark) {
    return {
      backgroundColor: token("card"),
      borderWidth: design.border.hairline,
      borderColor: token("border"),
      boxShadow: [{ ...design.shadow.lightBar, color: withAlpha(token("foreground"), design.alpha.lightBarShadow) }],
      glassEffect: "none",
      glassTintColor: undefined,
    };
  }
  if (glass && shaderGlass()) {
    return {
      borderWidth: 0,
      backgroundColor: "transparent",
      boxShadow: [{ ...design.shadow.tabBar, color: withAlpha(backdrop(), design.alpha.barShadow) }],
    };
  }
  if (glass && real) {
    return {
      borderWidth: 0,
      backgroundColor: withAlpha(token("background"), design.alpha.barFill),
      glassEffect: "clear interactive",
      glassTintColor: withAlpha(token("background"), design.alpha.barTint),
      backdropFilter: design.blurFilter(design.blur.tabBar),
    };
  }
  return {
    ...frost(token("background")),
    ...specularOverlaySheen(glass, dark),
    borderWidth: design.border.hairline,
    borderColor: glass ? withAlpha(token("foreground"), design.alpha.barEdge) : token("border"),
    boxShadow: [{ ...design.shadow.tabBar, color: withAlpha(backdrop(), design.alpha.barShadow) }],
    glassEffect: "none",
    glassTintColor: undefined,
  };
}

function barGap(): number {
  const bottom = safeArea().bottom;
  return platform.os === "ios" ? Math.max(bottom - design.space.tabBar.iosSink, design.space.tabBar.iosMin) : bottom + design.space.tabBar.lift;
}

export function ThemedTabBar(props: ThemedTabBarProps): JSX.Element {
  const [own, rest] = split(props, THEMED_OWN);
  const glass = useGlass();
  const dark = () => colorScheme() === "dark";
  return (
    <View
      {...rest}
      class={classes("flex-row rounded-full px-1 py-1", rest.class)}
      style={[{ marginBottom: barGap(), marginLeft: design.space.tabBar.side + safeArea().left, marginRight: design.space.tabBar.side + safeArea().right }, barSurface(glass(), nativeGlass(), dark()), rest.style]}
    >
      <LiquidGlass clear radius={design.radius.pill} tint={withAlpha(token("background"), design.alpha.barTint)} veil={withAlpha(token("background"), design.alpha.barFill)} />
      <Each of={own.tabs} key="index">
        {(tab, index) => {
          const at = index();
          const active = () => own.selected() === at;
          return (
            <View
              testID={tab().testId}
              accessible
              role="tab"
              accessibilityState={{ selected: active() }}
              accessibilityLabel={tab().label}
              class="flex-1 items-center justify-center"
              style={{
                borderRadius: design.radius.pill,
                paddingVertical: design.space.tabBar.item,
                gap: design.space.tabBar.itemGap,
                backgroundColor: active() ? withAlpha(token("primary"), design.alpha.tabSelected) : "transparent",
              }}
              focusVisibleStyle={focusRing()}
              onPress={() => {
                own.selected.set(at);
                own.onChange?.(at);
              }}
            >
              <Image src={svgUri(tab().svg)} style={{ width: design.icon.themedTab, height: design.icon.themedTab, tintColor: active() ? token("primary") : token("foreground") } as ImageStyle} />
              <Text style={{ fontFamily: token("font-sans"), fontWeight: active() ? design.weight.semibold : design.weight.regular, fontSize: design.font.tabBarLabel, lineHeight: design.font.tabBarLine, numberOfLines: 1, color: token("foreground") }}>
                {tab().label}
              </Text>
            </View>
          );
        }}
      </Each>
    </View>
  );
}