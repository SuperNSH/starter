import { PanResponder, Text, View, token } from "nsh";
import { t } from "nsh/i18n";
import { Window } from "nsh/desktop";
import { IconSvgButton } from "../../ui/Button";
import { lucide } from "../../ui/Icons";
import { PaletteBody } from "./bodies";
import { PALETTE_TITLE_KEY } from "./keys";
import {
  BODY,
  PALETTE_SLUG,
  PALETTE_TITLE,
  TITLE_BAR,
  editPalette,
  layoutPalette,
  paletteAt,
  paletteSize,
  snapPalette,
} from "./state";
import type { Floating, PaletteId } from "./state";
import { clampPos, zOf } from "./geometry";
import type { Pos } from "./geometry";
import { frost } from "../../ui/Glass";
import { opensWindows } from "../../ui/Desktop";
import * as design from "../../ui/Design";

const COLLAPSE = lucide('<path d="m18 15-6-6-6 6"/>');
const EXPAND = lucide('<path d="m6 9 6 6 6-6"/>');
const CLOSE = lucide('<path d="M18 6 6 18"/><path d="m6 6 12 12"/>');
const POP_OUT = lucide('<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>');

function Handle(props: { f: Floating; id: PaletteId }) {
  const { f, id } = props;
  let origin: Pos | null = null;
  const settle = () => {
    if (origin === null) return;
    origin = null;
    snapPalette(f, id);
  };
  const responder = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderGrant: () => {
      f.front(id);
      origin = paletteAt(layoutPalette(f.layout(), id), f.area());
    },
    onPanResponderMove: (_event, gesture) => {
      if (origin === null) return;
      const area = f.area();
      const to = { x: origin.x + gesture.dx, y: origin.y + gesture.dy };
      f.layout.set(
        editPalette(f.layout(), id, (p) => ({
          ...p,
          pos: clampPos(to, paletteSize(p), area),
          dock: { h: null, v: null },
        })),
      );
    },
    onPanResponderRelease: settle,
    onPanResponderTerminate: settle,
  });
  return (
    <View
      {...responder.panHandlers}
      testID={`floating-handle-${PALETTE_SLUG[id]}`}
      accessibilityLabel={`Move ${PALETTE_TITLE[id]}`}
      class="flex-1 justify-center self-stretch pl-3"
    >
      <Text class="text-sm font-semibold text-foreground">{t(PALETTE_TITLE_KEY[id])}</Text>
    </View>
  );
}

const TITLE_BUTTON = { width: 26, height: 26, borderRadius: design.demo.radius.tool, borderWidth: 0, backgroundColor: "transparent" };

function TitleBar(props: { f: Floating; id: PaletteId }) {
  const { f, id } = props;
  const title = PALETTE_TITLE[id];
  const collapsed = () => layoutPalette(f.layout(), id).collapsed;
  const toggleCollapsed = () => f.commit((l) => editPalette(l, id, (p) => ({ ...p, collapsed: !p.collapsed })));
  const close = () => f.commit((l) => editPalette(l, id, (p) => ({ ...p, open: false })));
  return (
    <View class="flex-row items-center border-b border-border" style={{ height: TITLE_BAR, paddingRight: 4, gap: 2 }}>
      <Handle f={f} id={id} />
      <If when={opensWindows()}>
        <IconSvgButton size={design.demo.icon.inline} style={TITLE_BUTTON} hoverStyle={{ backgroundColor: token("accent") }} svg={POP_OUT} name={`Pop out ${title}`} onPress={() => f.popOut(id)} />
      </If>
      <If when={collapsed()} else={<IconSvgButton size={design.demo.icon.inline} style={TITLE_BUTTON} hoverStyle={{ backgroundColor: token("accent") }} svg={COLLAPSE} name={`Collapse ${title}`} onPress={toggleCollapsed} />}>
        <IconSvgButton size={design.demo.icon.inline} style={TITLE_BUTTON} hoverStyle={{ backgroundColor: token("accent") }} svg={EXPAND} name={`Expand ${title}`} onPress={toggleCollapsed} />
      </If>
      <IconSvgButton size={design.demo.icon.inline} style={TITLE_BUTTON} hoverStyle={{ backgroundColor: token("accent") }} svg={CLOSE} name={`Close ${title}`} onPress={close} />
    </View>
  );
}

export function FloatingPalette(props: { f: Floating; id: PaletteId }) {
  const { f, id } = props;
  const placed = () => paletteAt(layoutPalette(f.layout(), id), f.area());
  return (
    <View
      testID={`floating-panel-${PALETTE_SLUG[id]}`}
      class="absolute flex-col overflow-hidden rounded-lg border border-border shadow-lg"
      style={{
        ...frost(token("card")),
        left: placed().x,
        top: placed().y,
        width: BODY[id].w,
        height: paletteSize(layoutPalette(f.layout(), id)).h,
        zIndex: zOf(f.layout().order, id),
      }}
      onTouchStart={() => f.front(id)}
    >
      <TitleBar f={f} id={id} />
      <If when={!layoutPalette(f.layout(), id).collapsed}>
        <View class="flex-1 p-2">
          <PaletteBody f={f} id={id} />
        </View>
      </If>
    </View>
  );
}

export function PoppedWindow(props: { f: Floating; id: PaletteId }) {
  const { f, id } = props;
  const body = BODY[id];
  return (
    <Window
      id={`floating-${PALETTE_SLUG[id]}`}
      kind="panel"
      open={f.isPopped(id)}
      title={t(PALETTE_TITLE_KEY[id])}
      defaultSize={{ width: body.w + 24, height: body.h + 24 }}
      level={f.onTop() ? "aboveDock" : "floating"}
      pointerEvents={f.clickThrough() ? "none" : "auto"}
      onOpenChange={(event) => {
        if (!event.open) f.setPopped(id, false);
      }}
    >
      <View class="flex-1 bg-card p-3 text-card-foreground">
        <PaletteBody f={f} id={id} />
      </View>
    </Window>
  );
}
