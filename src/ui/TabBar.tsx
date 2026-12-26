import { colorScheme, effect, Image, platform, safeArea, split, Text, token, View } from "nsh";
import { LiquidGlass } from "./LiquidGlass";
// why: the web's nsh/mobile has no Icon export, so importing it by name stops the page from loading.
import * as mobile from "nsh/mobile";
import { Native } from "starter-native";
import type { TabBarItem } from "nsh/mobile";
import type { ImageStyle, JSX, Signal, ViewProps, ViewStyle } from "nsh";
import { drawnGlass, frost, nativeGlass, specularOverlaySheen, useGlass } from "./Glass";
import { focusRing } from "./GlassButton";
import { lucide, svgUri } from "./Icons";
import { classes } from "./Style";
import { backdrop, withAlpha } from "./Tokens";
import * as design from "./Design";

// why: NSH's iOS TabBar fits an SVG icon into a 24 pt slot, whatever size the SVG declares.
const SYSTEM_SLOT = 24;
const LUCIDE_GRID = 24;
const SYSTEM_INSET = (LUCIDE_GRID * (SYSTEM_SLOT / design.icon.tab - 1)) / 2;

export function tabItem(title: string, icon?: TabBarItem["icon"]): TabBarItem {
  return icon === undefined || icon === null ? { title } : { title, icon };
}

export function systemTabIcon(body: string): JSX.Element {
  return <mobile.Icon svg={lucide(body, SYSTEM_INSET)} />;
}

function useNativeType(): void {
  if (platform.os !== "ios" && platform.os !== "android") return;
  effect(() => {
    const family = token("font-sans").split(",")[0]!.trim().replace(/^["']|["']$/g, "");
    Native?.controlType?.(family, design.sized(design.font.control));
    Native?.tabBarType?.(family, design.font.caption, design.weight.medium, token("foreground"));
  });
}

export interface MobileTabBarProps {
  items: TabBarItem[];
  selected: Signal<number>;
  onChange?: (index: number) => void;
}

export function MobileTabBar(props: MobileTabBarProps): JSX.Element {
  useNativeType();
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
  if (glass && drawnGlass()) {
    return {
      borderWidth: 0,
      backgroundColor: "transparent",
      boxShadow: [
        dark
          ? { ...design.shadow.tabBar, color: withAlpha(backdrop(), design.alpha.strong) }
          : { ...design.shadow.lightBar, color: withAlpha(token("foreground"), design.alpha.faint) },
      ],
    };
  }
  if (!dark) {
    return {
      backgroundColor: token("card"),
      borderWidth: design.border.hairline,
      borderColor: token("border"),
      boxShadow: [{ ...design.shadow.lightBar, color: withAlpha(token("foreground"), design.alpha.faint) }],
      glassEffect: "none",
      glassTintColor: undefined,
    };
  }
  if (glass && real) {
    return {
      borderWidth: 0,
      backgroundColor: withAlpha(token("background"), design.glass.barFill),
      glassEffect: "clear interactive",
      glassTintColor: withAlpha(token("background"), design.glass.barTint),
      backdropFilter: design.blurFilter(design.blur.clearControl),
    };
  }
  return {
    ...frost(token("background")),
    ...specularOverlaySheen(glass, dark),
    borderWidth: design.border.hairline,
    borderColor: glass ? withAlpha(token("foreground"), design.alpha.tint) : token("border"),
    boxShadow: [{ ...design.shadow.tabBar, color: withAlpha(backdrop(), design.alpha.strong) }],
    glassEffect: "none",
    glassTintColor: undefined,
  };
}

function barGap(): number {
  const bottom = safeArea().bottom;
  return platform.os === "ios" ? Math.max(bottom - design.space.tabBar.sink, design.space.sm) : bottom + design.space.sm;
}

export function ThemedTabBar(props: ThemedTabBarProps): JSX.Element {
  const [own, rest] = split(props, THEMED_OWN);
  const glass = useGlass();
  const dark = () => colorScheme() === "dark";
  useNativeType();
  return (
    <View
      {...rest}
      role="tablist"
      class={classes("flex-row rounded-full", rest.class)}
      style={[{ height: design.height.tabBar, paddingVertical: design.space.tabBar.inset, paddingHorizontal: design.space.tabBar.inset + design.space.tabBar.spread, marginBottom: barGap(), marginLeft: design.space.tabBar.side + safeArea().left, marginRight: design.space.tabBar.side + safeArea().right }, barSurface(glass(), nativeGlass(), dark()), rest.style]}
    >
      <LiquidGlass clear radius={design.radius.pill} tint={withAlpha(token("background"), design.glass.barTint)} veil={withAlpha(token("background"), design.glass.barFill)} />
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
                paddingTop: design.space.tabBar.item + design.space.tabBar.drop,
                paddingBottom: design.space.tabBar.item,
                gap: design.space.hair,
              }}
              focusVisibleStyle={focusRing()}
              onPress={() => {
                own.selected.set(at);
                own.onChange?.(at);
              }}
            >
              <View
                testID={`${tab().testId}-pill`}
                style={{
                  position: "absolute",
                  top: 0,
                  bottom: 0,
                  left: -design.space.tabBar.spread,
                  right: -design.space.tabBar.spread,
                  borderRadius: design.radius.pill,
                  backgroundColor: active() ? withAlpha(token("primary"), design.alpha.tint) : "transparent",
                }}
              />
              <Image src={svgUri(tab().svg)} style={{ width: design.icon.tab, height: design.icon.tab, tintColor: active() ? token("primary") : token("foreground") } as ImageStyle} />
              <Text style={{ fontFamily: token("font-sans"), fontWeight: design.weight.medium, fontSize: design.font.caption, lineHeight: design.font.body, numberOfLines: 1, color: token("foreground") }}>
                {tab().label}
              </Text>
            </View>
          );
        }}
      </Each>
    </View>
  );
}