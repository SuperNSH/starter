import { Image, split, token, View } from "nsh";
import type { ButtonProps as BaseButtonProps } from "nsh/base";
import type { JSX, ViewProps } from "nsh";
import { Button } from "./Button";
import { CHEVRON_RIGHT, svgUri } from "./Icons";
import { Divider, rowHeight } from "./Layout";
import { focusRing, hoverWash, pressWash, rowSelectedWash } from "./State";
import { classes } from "./Style";
import { Caption, RowLabel } from "./Text";
import { withAlpha } from "./Tokens";
import * as design from "./Design";

const ROW_CLASS = "flex-row items-center rounded-(--radius-control) transition-colors";

export function Chevron(props: Omit<ViewProps, "children">): JSX.Element {
  return (
    <View {...props}>
      <Image src={svgUri(CHEVRON_RIGHT)} style={{ width: design.icon.medium, height: design.icon.medium, tintColor: token("muted-foreground") }} />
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
      class={classes("-mx-2", ROW_CLASS, rest.class)}
      style={[{ minHeight: rowHeight(false), paddingHorizontal: 0 }, rest.style]}
      selectedStyle={rowSelectedWash()}
      hoverStyle={rest.selected ? rowSelectedWash() : hoverWash()}
      activeStyle={{ ...pressWash(), opacity: 1 }}
      focusVisibleStyle={focusRing()}
    >
      <View testID={own.testID} class="flex-1 flex-row items-center gap-2 px-2 py-1">
        <RowLabel class="flex-1" numberOfLines={1}>{own.label}</RowLabel>
        {own.trailing}
      </View>
    </Button>
  );
}

export interface ListRowProps extends Omit<BaseButtonProps, "accessibilityLabel"> {
  title: string;
  detail: string;
  first?: boolean;
  testID?: string;
  onPress: () => void;
}

const LIST_ROW_OWN = ["title", "detail", "first", "testID", "children"] as const;

export function ListRow(props: ListRowProps): JSX.Element {
  const [own, rest] = split(props, LIST_ROW_OWN);
  return (
    <View class="w-full flex-col">
      <If when={!own.first}>
        {() => <Divider />}
      </If>
      <Button
        {...rest}
        name={own.title}
        variant="ghost"
        class={classes("-mx-2", ROW_CLASS, rest.class)}
        style={[{ minHeight: rowHeight(true), paddingHorizontal: 0 }, rest.style]}
        selectedStyle={rowSelectedWash()}
        hoverStyle={rest.selected ? rowSelectedWash() : hoverWash()}
        activeStyle={{ ...pressWash(), opacity: 1 }}
        focusVisibleStyle={focusRing()}
      >
        <View testID={own.testID} class="flex-1 flex-row items-center gap-3 px-2 py-2">
          <View class="flex-1 min-w-0 gap-1">
            <RowLabel numberOfLines={1}>{own.title}</RowLabel>
            <Caption numberOfLines={1}>{own.detail}</Caption>
          </View>
          <Chevron />
        </View>
      </Button>
    </View>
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
      hoverStyle={{ backgroundColor: withAlpha(token("foreground"), design.alpha.hover), borderColor: withAlpha(token("primary"), design.alpha.strong) }}
      activeStyle={{ ...pressWash(), opacity: 1 }}
      focusVisibleStyle={focusRing()}
    >
      <View testID={own.testID} class="flex-1 flex-row items-start gap-3 p-4">
        <If when={own.icon}>
          {(icon) => (
            <View
              testID={own.testID === undefined ? undefined : `${own.testID}-icon`}
              class="items-center justify-center"
              style={{ marginTop: design.space.xs, width: design.height.dense, height: design.height.dense, borderRadius: design.radius.control, backgroundColor: withAlpha(token("primary"), design.alpha.soft), borderWidth: design.border.hairline, borderColor: withAlpha(token("primary"), design.alpha.quarter) }}
            >
              <Image src={svgUri(icon())} style={{ width: design.icon.medium, height: design.icon.medium, tintColor: token("primary") }} />
            </View>
          )}
        </If>
        <View class="flex-1 min-w-0 gap-1">
          <RowLabel numberOfLines={1}>{own.title}</RowLabel>
          <Caption numberOfLines={2}>{own.summary}</Caption>
        </View>
        <If when={own.count !== undefined}>
          {() => (
            <Caption class="self-center font-mono">{own.count ?? ""}</Caption>
          )}
        </If>
        <Chevron class="self-center" />
      </View>
    </Button>
  );
}
