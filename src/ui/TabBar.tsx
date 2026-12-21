import { Image, platform, safeArea, split, Text, token, View } from "nsh";
import { TabBar as SystemTabBar } from "nsh/mobile";
import type { TabBarItem } from "nsh/mobile";
import type { ImageStyle, JSX, Signal, ViewProps, ViewStyle } from "nsh";
import { frost, nativeGlass, useGlass } from "./Glass";
import { svgUri } from "./Icons";
import { classes } from "./Style";
import { withAlpha } from "./Tokens";

export function tabItem(title: string, icon?: string | null): TabBarItem {
  return icon === undefined || icon === null ? { title } : { title, icon };
}

export interface MobileTabBarProps {
  items: TabBarItem[];
  selected: Signal<number>;
  onChange?: (index: number) => void;
}

export function MobileTabBar(props: MobileTabBarProps): JSX.Element {
  return (
    <SystemTabBar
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

function barSurface(real: boolean): ViewStyle {
  if (real) {
    return {
      borderWidth: 0,
      backgroundColor: withAlpha(token("background"), 0.42),
      glassEffect: "clear interactive",
      glassTintColor: withAlpha(token("background"), 0.48),
      backdropFilter: "blur(12px) saturate(1.4)",
    };
  }
  return { ...frost(token("background")), borderWidth: 1, borderColor: token("border"), glassEffect: "none", glassTintColor: undefined };
}

function barGap(): number {
  const bottom = safeArea().bottom;
  return platform.os === "ios" ? Math.max(bottom - 12, 8) : bottom + 8;
}

export function ThemedTabBar(props: ThemedTabBarProps): JSX.Element {
  const [own, rest] = split(props, THEMED_OWN);
  const glass = useGlass();
  return (
    <View
      {...rest}
      class={classes("mx-5 flex-row rounded-full px-1.5 py-1", rest.class)}
      style={[{ marginBottom: barGap() }, barSurface(glass() && nativeGlass()), rest.style]}
    >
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
              class="flex-1 items-center justify-center rounded-full"
              style={{ paddingVertical: 5, gap: 2, backgroundColor: active() ? withAlpha(token("primary"), 0.16) : "transparent" }}
              onPress={() => {
                own.selected.set(at);
                own.onChange?.(at);
              }}
            >
              <Image src={svgUri(tab().svg)} style={{ width: 24, height: 24, tintColor: active() ? token("primary") : token("foreground") } as ImageStyle} />
              <Text style={{ fontFamily: token("font-sans"), fontWeight: active() ? 600 : 400, fontSize: 10, lineHeight: 12, numberOfLines: 1, color: token("foreground") }}>
                {tab().label}
              </Text>
            </View>
          );
        }}
      </Each>
    </View>
  );
}
