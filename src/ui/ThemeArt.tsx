import { Image, platform, Text, token, View } from "nsh";
import { Button as BaseButton } from "nsh/base";
import type { JSX } from "nsh";
import { COPY, PENCIL, svgUri, TRASH } from "./Icons";
import { focusRing, hoverDim, hoverWash, pressDim, pressWash } from "./State";
import { tileBox, TileFace } from "./Tile";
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
    <View class="flex-1 flex-col justify-between p-3" style={{ backgroundColor: c().background }}>
      <View class="flex-row items-center justify-between gap-2">
        <Text style={{ fontSize: 17, fontWeight: 600, color: c().foreground, lineHeight: 20 }}>Aa</Text>
        <View
          class="flex-row items-center gap-1 px-2"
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
        class="flex-row items-center gap-2 px-2 py-1"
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
      style={{ width: design.sized(design.height.action), height: design.sized(design.height.action) }}
      hoverStyle={props.danger ? { backgroundColor: withAlpha(token("destructive"), design.alpha.soft) } : hoverWash()}
      activeStyle={props.danger ? { backgroundColor: withAlpha(token("destructive"), design.alpha.medium) } : pressWash()}
      focusVisibleStyle={focusRing()}
    >
      <Image
        src={svgUri(props.svg)}
        style={{ width: design.icon.tiny, height: design.icon.tiny, tintColor: props.danger ? token("destructive") : token("muted-foreground") }}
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
}

export function ThemeTileCard(props: ThemeTileCardProps): JSX.Element {
  return (
    <View
      testID={props.testID}
      class="flex-col items-center gap-1"
      style={{ width: design.layout.themeTileWidth + design.space.sm }}
      onMouseEnter={props.onHoverStart}
      onMouseLeave={props.onHoverEnd}
    >
      <BaseButton
        accessibilityLabel={props.name}
        accessibilityState={{ selected: props.active }}
        onPress={props.onSelect}
        class="flex-col items-center gap-2 transition-colors"
        style={tileBox(design.layout.themeTileWidth)}
        hoverStyle={hoverDim()}
        activeStyle={pressDim()}
        focusVisibleStyle={focusRing()}
      >
        <TileFace label={props.name} selected={props.active} width={design.layout.themeTileWidth} height={design.height.themeTile}>
          <ThemeArt colors={props.colors} />
        </TileFace>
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
