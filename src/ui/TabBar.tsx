import { Image, safeArea, split, Text, token, View } from "nsh";
import { TabBar as SystemTabBar } from "nsh/mobile";
import type { TabBarItem } from "nsh/mobile";
import type { ImageStyle, JSX, Signal, ViewProps } from "nsh";
import { nativeGlass, useGlass } from "./Glass";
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

export function ThemedTabBar(props: ThemedTabBarProps): JSX.Element {
  const [own, rest] = split(props, THEMED_OWN);
  const glass = useGlass();
  const frosted = () => glass() && nativeGlass();
  return (
    <View
      {...rest}
      class={classes(frosted() ? "mx-5 flex-row px-1.5 py-1" : "w-full flex-row pt-1.5", rest.class)}
      style={[
        frosted()
          ? {
              marginBottom: safeArea().bottom + 8,
              borderRadius: 999,
              borderWidth: 0,
              backgroundColor: withAlpha(token("background"), 0.42),
              glassEffect: "clear interactive",
              glassTintColor: withAlpha(token("background"), 0.48),
              backdropFilter: "blur(12px) saturate(1.4)",
            }
          : {
              paddingBottom: safeArea().bottom + 6,
              borderTopWidth: 1,
              borderTopColor: withAlpha(token("border"), 0.6),
              backgroundColor: withAlpha(token("background"), 0.95),
            },
        rest.style,
      ]}
    >
      <Each of={own.tabs} key="index">
        {(tab, index) => {
          const at = index();
          const active = () => own.selected() === at;
          return (
            <View
              testID={tab().testId}
              accessible
              accessibilityLabel={tab().label}
              class="flex-1 items-center justify-center rounded-full"
              style={{
                paddingVertical: frosted() ? 5 : 2,
                gap: frosted() ? 2 : 4,
                backgroundColor: frosted() && active() ? withAlpha(token("foreground"), 0.14) : "transparent",
              }}
              onPress={() => {
                own.selected.set(at);
                own.onChange?.(at);
              }}
            >
              <View
                class={frosted() ? "items-center justify-center" : "h-[30px] w-14 items-center justify-center rounded-full"}
                style={frosted() ? undefined : { backgroundColor: withAlpha(token("primary"), active() ? 0.14 : 0) }}
              >
                <Image
                  src={svgUri(tab().svg)}
                  style={{
                    width: frosted() ? 24 : 22,
                    height: frosted() ? 24 : 22,
                    tintColor: active()
                      ? token("primary")
                      : frosted()
                        ? token("foreground")
                        : token("muted-foreground"),
                  } as ImageStyle}
                />
              </View>
              <Text
                class={frosted() ? undefined : "font-medium"}
                style={{
                  fontFamily: frosted() ? token("font-sans") : undefined,
                  fontWeight: frosted() ? 400 : undefined,
                  fontSize: frosted() ? 10 : 12,
                  lineHeight: frosted() ? 12 : 16,
                  numberOfLines: 1,
                  color: active()
                    ? token("primary")
                    : frosted()
                      ? token("foreground")
                      : token("muted-foreground"),
                }}
              >
                {tab().label}
              </Text>
            </View>
          );
        }}
      </Each>
    </View>
  );
}
