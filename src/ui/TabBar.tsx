import { Image, safeArea, split, Text, token, View } from "nsh";
import { TabBar as SystemTabBar } from "nsh/mobile";
import type { TabBarItem } from "nsh/mobile";
import type { ImageStyle, JSX, Signal, ViewProps } from "nsh";
import { svgUri } from "./Icons";
import { classes } from "./Style";
import { withAlpha } from "./Tokens";

export function tabItem(title: string, icon?: string | null): TabBarItem {
  return icon === undefined || icon === null ? { title } : { title, icon };
}

export interface MobileTabBarProps {
  items: TabBarItem[];
  selected: Signal<number>;
  /** The user picked a tab, after `selected` took it. */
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
  /** The user picked a tab, after `selected` took it. */
  onChange?: (index: number) => void;
}

const THEMED_OWN = ["tabs", "selected", "onChange", "children"] as const;

export function ThemedTabBar(props: ThemedTabBarProps): JSX.Element {
  const [own, rest] = split(props, THEMED_OWN);
  return (
    <View
      {...rest}
      class={classes("w-full flex-row pt-1.5", rest.class)}
      style={[
        {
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
          return (
            <View
              testID={tab().testId}
              accessible
              accessibilityLabel={tab().label}
              class="flex-1 items-center gap-1"
              onPress={() => {
                own.selected.set(at);
                own.onChange?.(at);
              }}
            >
              <View
                class="h-[30px] w-14 items-center justify-center rounded-full"
                style={{ backgroundColor: withAlpha(token("primary"), own.selected() === at ? 0.14 : 0) }}
              >
                <Image
                  src={svgUri(tab().svg)}
                  style={{ width: 22, height: 22, tintColor: own.selected() === at ? token("primary") : token("muted-foreground") } as ImageStyle}
                />
              </View>
              <Text
                class="text-xs font-medium"
                style={{ numberOfLines: 1, color: own.selected() === at ? token("primary") : token("muted-foreground") }}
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
