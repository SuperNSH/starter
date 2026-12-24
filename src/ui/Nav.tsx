import { Image, split, Text, token, View } from "nsh";
import type { ButtonProps as BaseButtonProps } from "nsh/base";
import type { JSX, ViewProps } from "nsh";
import { Button, focusRing } from "./Button";
import { CHEVRON_RIGHT, svgUri } from "./Icons";
import { classes } from "./Style";
import { withAlpha } from "./Tokens";
import * as design from "./Design";

const ROW_CLASS = "w-full flex-row items-center rounded-(--radius-control) transition-colors hover:bg-accent";

export function Chevron(props: Omit<ViewProps, "children">): JSX.Element {
  return (
    <View {...props}>
      <Image src={svgUri(CHEVRON_RIGHT)} style={{ width: design.icon.chevron, height: design.icon.chevron, tintColor: token("muted-foreground") }} />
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
      class={classes(ROW_CLASS, rest.class)}
      style={[{ minHeight: design.sized(design.height.navRow), paddingHorizontal: 0 }, rest.style]}
      selectedStyle={{ backgroundColor: token("accent"), borderColor: token("primary") }}
      activeStyle={{ opacity: design.opacity.rowPress }}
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
      style={[{ minHeight: design.sized(design.height.listRow), paddingHorizontal: 0 }, rest.style]}
      activeStyle={{ opacity: design.opacity.rowPress }}
      focusVisibleStyle={focusRing()}
    >
      <View testID={own.testID} class="flex-1 flex-row items-center gap-3 px-2 py-2">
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
  icon?: string;
  count?: string;
  testID?: string;
  onPress: () => void;
}

const NAV_TILE_OWN = ["title", "summary", "icon", "count", "testID", "children"] as const;

export function NavTile(props: NavTileProps): JSX.Element {
  const [own, rest] = split(props, NAV_TILE_OWN);
  return (
    <Button
      {...rest}
      name={own.title}
      variant="ghost"
      class={classes("grow basis-64 border bg-card", rest.class)}
      style={[{ minHeight: design.height.navTile, borderRadius: design.radius.card, borderColor: token("border"), paddingHorizontal: 0, alignItems: "stretch", justifyContent: "flex-start" }, rest.style]}
      hoverStyle={{ backgroundColor: withAlpha(token("foreground"), design.alpha.navTileHover), borderColor: withAlpha(token("primary"), design.alpha.navTileHoverEdge) }}
      activeStyle={{ opacity: design.opacity.navTilePress }}
      focusVisibleStyle={focusRing()}
    >
      <View testID={own.testID} class="flex-1 flex-row items-center gap-3 p-4">
        <If when={own.icon}>
          {(icon) => (
            <View
              class="items-center justify-center"
              style={{ width: design.height.tileBadge, height: design.height.tileBadge, borderRadius: design.radius.control, backgroundColor: withAlpha(token("primary"), design.alpha.badgeFill), borderWidth: design.border.hairline, borderColor: withAlpha(token("primary"), design.alpha.badgeEdge) }}
            >
              <Image src={svgUri(icon())} style={{ width: design.icon.tileBadge, height: design.icon.tileBadge, tintColor: token("primary") }} />
            </View>
          )}
        </If>
        <View class="flex-1 min-w-0 gap-1">
          <Text class="text-sm font-semibold text-card-foreground" style={{ numberOfLines: 1 }}>
            {own.title}
          </Text>
          <Text class="text-xs text-muted-foreground" style={{ numberOfLines: 2, lineHeight: design.font.tileSummaryLine }}>
            {own.summary}
          </Text>
        </View>
        <If when={own.count !== undefined}>
          {() => (
            <Text class="font-mono text-xs text-muted-foreground">
              {own.count ?? ""}
            </Text>
          )}
        </If>
        <Chevron />
      </View>
    </Button>
  );
}
