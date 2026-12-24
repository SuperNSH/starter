import { Image, platform, Text, token, View } from "nsh";
import { Button as BaseButton } from "nsh/base";
import type { JSX } from "nsh";
import { focusRing } from "./Button";
import { COPY, PENCIL, svgUri, TRASH } from "./Icons";
import { withAlpha } from "./Tokens";
import * as design from "./Design";

export interface ThemePreviewColors {
  readonly background: string;
  readonly foreground: string;
  readonly sidebar: string;
  readonly card: string;
  readonly border: string;
  readonly primary: string;
  readonly primaryForeground: string;
  readonly dots: readonly string[];
}

export function ThemeArt(props: { colors: ThemePreviewColors }): JSX.Element {
  const c = () => props.colors;
  return (
    <View class="flex-1 flex-col justify-between p-2.5" style={{ backgroundColor: c().background }}>
      <View class="flex-row items-center justify-between gap-1.5">
        <Text style={{ fontSize: 17, fontWeight: 600, color: c().foreground, lineHeight: 20 }}>Aa</Text>
        <View
          class="flex-row items-center gap-1 px-1.5"
          style={{
            height: 20,
            borderRadius: 4,
            backgroundColor: c().primary,
          }}
        >
          <Text style={{ fontSize: 10, fontWeight: 600, color: c().primaryForeground }}>UI</Text>
        </View>
      </View>
      <View
        class="flex-row items-center gap-1.5 px-2 py-1"
        style={{
          borderRadius: 4,
          backgroundColor: c().card,
          borderWidth: 1,
          borderColor: c().border,
        }}
      >
        <View style={{ width: 10, height: 3, borderRadius: 1.5, backgroundColor: c().primary }} />
        <View style={{ flex: 1, height: 3, borderRadius: 1.5, backgroundColor: withAlpha(c().foreground, 0.25) }} />
      </View>
      <View class="flex-row items-center">
        {c().dots.slice(0, 6).map((dot, index) => (
          <View
            style={{
              width: 13,
              height: 13,
              borderRadius: 7,
              backgroundColor: dot,
              marginLeft: index === 0 ? 0 : -3,
              borderWidth: 1.5,
              borderColor: c().background,
            }}
          />
        ))}
      </View>
    </View>
  );
}

function MiniAction(props: { testID: string; label: string; svg: string; danger?: boolean; onPress: () => void }): JSX.Element {
  return (
    <BaseButton
      testID={props.testID}
      accessibilityLabel={props.label}
      onPress={props.onPress}
      class="items-center justify-center rounded-(--radius-chip) transition-colors"
      style={{ width: design.sized(design.layout.themeTileActionWidth), height: design.sized(design.height.themeTileAction) }}
      hoverStyle={{ backgroundColor: withAlpha(props.danger ? token("destructive") : token("foreground"), design.alpha.themeActionHover) }}
      activeStyle={{ backgroundColor: withAlpha(props.danger ? token("destructive") : token("foreground"), design.alpha.themeActionPress) }}
      focusVisibleStyle={focusRing()}
    >
      <Image
        src={svgUri(props.svg)}
        style={{ width: design.icon.tileAction, height: design.icon.tileAction, tintColor: props.danger ? token("destructive") : token("muted-foreground") }}
      />
    </BaseButton>
  );
}

export interface ThemeTileCardProps {
  testID: string;
  name: string;
  active: boolean;
  custom: boolean;
  colors: ThemePreviewColors;
  editLabel: string;
  duplicateLabel: string;
  deleteLabel: string;
  editTestID: string;
  duplicateTestID: string;
  deleteTestID: string;
  onSelect: () => void;
  onEdit: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onHoverStart: () => void;
  onHoverEnd: () => void;
  onContextMenu: (at: { x: number; y: number }) => void;
}

export function ThemeTileCard(props: ThemeTileCardProps): JSX.Element {
  return (
    <View
      testID={props.testID}
      class="flex-col items-center gap-1"
      style={{ width: design.layout.themeTileWidth + design.space.tile.outset }}
      onMouseEnter={props.onHoverStart}
      onMouseLeave={props.onHoverEnd}
      onContextMenu={(e) => props.onContextMenu(e.pagePosition)}
    >
      <BaseButton
        accessibilityLabel={props.name}
        accessibilityState={{ selected: props.active }}
        onPress={props.onSelect}
        class="flex-col items-center gap-2 transition-colors"
        style={{ width: design.layout.themeTileWidth + design.space.tile.outset, paddingHorizontal: design.space.tile.side, paddingVertical: design.space.tile.block }}
        hoverStyle={{ opacity: design.opacity.themeTileHover }}
        activeStyle={{ opacity: design.opacity.themeTilePress }}
        focusVisibleStyle={focusRing()}
      >
        <View
          class="overflow-hidden"
          style={{
            width: design.layout.themeTileWidth,
            height: design.height.themeTile,
            borderRadius: design.radius.control + design.radius.tileStep,
            padding: design.space.tile.well,
            borderWidth: design.border.strong,
            borderColor: props.active ? token("primary") : "transparent",
          }}
        >
          <View
            class="flex-1 overflow-hidden"
            style={{
              borderRadius: design.radius.control - design.radius.tileStep,
              borderWidth: design.border.hairline,
              borderColor: props.active ? withAlpha(token("primary"), design.alpha.themeTileEdge) : token("border"),
            }}
          >
            <ThemeArt colors={props.colors} />
          </View>
        </View>
        <Text
          class="text-xs text-center"
          style={{
            fontWeight: props.active ? design.weight.semibold : design.weight.regular,
            color: props.active ? token("foreground") : token("muted-foreground"),
            numberOfLines: 1,
          }}
        >
          {props.name}
        </Text>
      </BaseButton>
      <View class={platform.desktop ? "flex-row items-center justify-center gap-1" : "flex-row items-center justify-center"}>
        <If when={props.custom}>
          <MiniAction testID={props.editTestID} label={props.editLabel} svg={PENCIL} onPress={props.onEdit} />
        </If>
        <MiniAction testID={props.duplicateTestID} label={props.duplicateLabel} svg={COPY} onPress={props.onDuplicate} />
        <If when={props.custom}>
          <MiniAction testID={props.deleteTestID} label={props.deleteLabel} svg={TRASH} danger onPress={props.onDelete} />
        </If>
      </View>
    </View>
  );
}
