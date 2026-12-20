import { Image, platform, split, Text, token, View } from "nsh";
import type { ButtonProps as BaseButtonProps, NavPageProps } from "nsh/base";
import type { JSX, ViewProps } from "nsh";
import { Button, focusRing } from "./Button";
import { svgUri } from "./Icons";
import { classes } from "./Style";

const ROW_CLASS = "w-full flex-row items-center rounded-(--radius) transition-colors hover:bg-accent";

function rowHeight(desktop: number, touch: number): number {
  return platform.desktop ? desktop : touch;
}

export function Chevron(props: Omit<ViewProps, "children">): JSX.Element {
  return (
    <View {...props}>
      <Text class={classes("text-sm text-muted-foreground", props.class)}>›</Text>
    </View>
  );
}

export interface NavRowProps extends Omit<BaseButtonProps, "accessibilityLabel"> {
  label: string;
  trailing?: JSX.Element;
  selected?: boolean;
  testID?: string;
  onPress: () => void;
}

const NAV_ROW_OWN = ["label", "trailing", "testID", "children"] as const;

export function NavRow(props: NavRowProps): JSX.Element {
  const [own, rest] = split(props, NAV_ROW_OWN);
  return (
    <Button
      {...rest}
      variant="ghost"
      name={own.label}
      class={classes(ROW_CLASS, "py-0.5 px-1", rest.class)}
      style={[{ minHeight: rowHeight(36, 44) }, rest.style]}
      selectedStyle={{ backgroundColor: token("accent"), borderColor: token("primary") }}
      activeStyle={{ opacity: 0.8 }}
      focusVisibleStyle={focusRing()}
    >
      <View testID={own.testID} class="flex-1 flex-row items-center gap-2 px-2 py-1.5">
        <Text class="flex-1 text-sm font-medium text-foreground" style={{ numberOfLines: 1 }}>
          {own.label}
        </Text>
        {own.trailing}
      </View>
    </Button>
  );
}

export interface ListRowProps extends Omit<BaseButtonProps, "accessibilityLabel"> {
  title: string;
  detail: string;
  testID?: string;
  onPress: () => void;
}

const LIST_ROW_OWN = ["title", "detail", "testID", "children"] as const;

export function ListRow(props: ListRowProps): JSX.Element {
  const [own, rest] = split(props, LIST_ROW_OWN);
  return (
    <Button
      {...rest}
      name={own.title}
      variant="ghost"
      class={classes(ROW_CLASS, rest.class)}
      style={[{ minHeight: rowHeight(44, 56) }, rest.style]}
      activeStyle={{ opacity: 0.8 }}
      focusVisibleStyle={focusRing()}
    >
      <View testID={own.testID} class="flex-1 flex-row items-center gap-3 px-3 py-2">
        <View class="flex-1 min-w-0 gap-0.5">
          <Text class="text-sm font-medium text-foreground" style={{ numberOfLines: 1 }}>
            {own.title}
          </Text>
          <Text class="text-xs text-muted-foreground" style={{ numberOfLines: 1 }}>
            {own.detail}
          </Text>
        </View>
        <Chevron />
      </View>
    </Button>
  );
}

export interface NavTileProps extends Omit<BaseButtonProps, "accessibilityLabel"> {
  title: string;
  summary: string;
  /** SVG markup of the glyph drawn in the tile's badge. */
  icon?: string;
  testID?: string;
  onPress: () => void;
}

const NAV_TILE_OWN = ["title", "summary", "icon", "testID", "children"] as const;
const TILE_RADIUS = 10;
const BADGE = 32;
const GLYPH = 16;

export function NavTile(props: NavTileProps): JSX.Element {
  const [own, rest] = split(props, NAV_TILE_OWN);
  return (
    <Button
      {...rest}
      name={own.title}
      variant="ghost"
      class={classes("grow basis-64 border bg-card", rest.class)}
      style={[{ minHeight: 64, borderRadius: TILE_RADIUS, borderColor: token("border"), paddingHorizontal: 0, alignItems: "stretch", justifyContent: "flex-start" }, rest.style]}
      hoverStyle={{ backgroundColor: token("accent") }}
      activeStyle={{ opacity: 0.85 }}
      focusVisibleStyle={focusRing()}
    >
      <View testID={own.testID} class="flex-1 flex-row items-start gap-3 p-3">
        <If when={own.icon}>
          {(icon) => (
            <View
              class="items-center justify-center border"
              style={{ width: BADGE, height: BADGE, borderRadius: 8, borderColor: token("border"), backgroundColor: token("muted") }}
            >
              <Image src={svgUri(icon())} style={{ width: GLYPH, height: GLYPH, tintColor: token("foreground") }} />
            </View>
          )}
        </If>
        <View class="flex-1 min-w-0" style={{ gap: 2 }}>
          <Text class="text-[13px] font-semibold text-card-foreground" style={{ numberOfLines: 1 }}>
            {own.title}
          </Text>
          <Text class="text-xs text-muted-foreground" style={{ numberOfLines: 2, lineHeight: 16 }}>
            {own.summary}
          </Text>
        </View>
      </View>
    </Button>
  );
}

/** The page look every screen shares; spread it on `<NavPage>` in JSX so the tokens stay reactive. */
export function themedHeaderProps(): Partial<NavPageProps> {
  const props: Partial<NavPageProps> = { style: { backgroundColor: token("background") } };
  if (platform.os === "ios") {
    props.headerLargeTitle = !platform.desktop;
    props.headerTransparent = !platform.desktop;
  } else if (platform.os === "android") {
    props.headerStyle = { backgroundColor: token("background"), color: token("foreground"), tintColor: token("foreground") };
  }
  return props;
}
