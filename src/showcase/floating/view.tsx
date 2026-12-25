import { Storage, View, effect, signal } from "nsh";
import { t } from "nsh/i18n";
import { Button, ChoiceButton } from "../../ui/Button";
import { Columns, Stack } from "../../ui/Columns";
import { SwitchRow } from "../../ui/Controls";
import { Card, PageBody, PageScroll, Section } from "../../ui/Layout";
import { SheetOf } from "../../ui/Sheet";
import { Body, Caption, PageIntro } from "../../ui/Text";
import { PaletteBody } from "./bodies";
import { PALETTE_TITLE_KEY, DOCK_KEY, LAYER_KEY, SWATCH_KEY, TOOL_KEY } from "./keys";
import { PoppedWindow } from "./palette";
import { Workspace, compact } from "./workspace";
import {
  LAYOUT_KEY,
  PALETTE_IDS,
  PALETTE_SLUG,
  PALETTE_TITLE,
  createFloating,
  defaultLayout,
  layoutPalette,
  paletteAt,
  parseLayout,
} from "./state";
import type { Floating, PaletteId, Paint } from "./state";
import { describeDock } from "./geometry";
import { opensWindows } from "../../ui/Desktop";

function frontId(f: Floating): PaletteId {
  const order = f.layout().order;
  return order[order.length - 1];
}

function positionText(f: Floating, id: PaletteId): string {
  const title = t(PALETTE_TITLE_KEY[id]);
  const p = layoutPalette(f.layout(), id);
  if (f.isPopped(id)) return `${title}: ${t("floating.pos.popped")}`;
  if (!p.open) return `${title}: ${t("floating.pos.closed")}`;
  const at = paletteAt(p, f.area());
  const dock = describeDock(p.dock);
  let line = t("floating.pos.at", { x: at.x.toFixed(0), y: at.y.toFixed(0) });
  if (dock !== "") line += t("floating.pos.docked", { dock: t(DOCK_KEY[dock as keyof typeof DOCK_KEY]) });
  if (p.collapsed) line += t("floating.pos.collapsed");
  return `${title}: ${line}`;
}

function PositionLine(props: { f: Floating; id: PaletteId }) {
  return (
    <Caption testID={`floating-pos-${PALETTE_SLUG[props.id]}`}>{positionText(props.f, props.id)}</Caption>
  );
}

function paintText(paint: Paint): string {
  let line = t("floating.paint.line", {
    tool: t(TOOL_KEY[paint.tool]),
    swatch: t(SWATCH_KEY[paint.swatch]),
    layer: t(LAYER_KEY[paint.layer]),
    n: paint.marks.length,
  });
  const last = paint.marks[paint.marks.length - 1];
  if (last !== undefined) line += t("floating.paint.last", { swatch: t(SWATCH_KEY[last.swatch]) });
  return line;
}

function Toolbar(props: { f: Floating }) {
  const { f } = props;
  const shown = (id: PaletteId) => (compact() ? f.sheet() === id : layoutPalette(f.layout(), id).open);
  return (
    <View class="flex-row flex-wrap items-center gap-2">
      {PALETTE_IDS.map((id) => (
        <ChoiceButton
          name={`Toggle ${PALETTE_TITLE[id]}`}
          selected={shown(id)}
          onPress={() => f.toggle(id, compact())}
        >
          {t(PALETTE_TITLE_KEY[id])}
        </ChoiceButton>
      ))}
      <View class="flex-1" />
      <Button
        variant="ghost"
        size="small"
        onPress={() => {
          f.popped.set({ Tools: false, Colors: false, Layers: false });
          f.commit(() => defaultLayout());
        }}
      >
        {t("floating.reset")}
      </Button>
    </View>
  );
}

function WindowSwitches(props: { f: Floating }) {
  const { f } = props;
  const state = () =>
    t("floating.windows.state", {
      through: t(f.clickThrough() ? "floating.windows.through" : "floating.windows.take"),
      level: t(f.onTop() ? "floating.windows.every_app" : "floating.windows.this_app"),
    });
  return (
    <View class="flex-col gap-2">
      <View class="flex-row flex-wrap items-center gap-6">
        <SwitchRow
          label={t("floating.windows.click_through")}
          name="Click-through"
          checked={f.clickThrough}
          onChange={(on) => f.clickThrough.set(on)}
        />
        <SwitchRow
          label={t("floating.windows.on_top")}
          name="Always on top"
          checked={f.onTop}
          onChange={(on) => f.onTop.set(on)}
        />
      </View>
      <View testID="floating-windows">
        <Caption>{state()}</Caption>
      </View>
      <Caption>{t("floating.windows.note")}</Caption>
    </View>
  );
}

function SheetPanel(props: { f: Floating; id: PaletteId }) {
  const open = signal(true);
  effect(() => {
    if (!open()) props.f.sheet.set(null);
  });
  return (
    <SheetOf open={open} title={t(PALETTE_TITLE_KEY[props.id])}>
      <PaletteBody f={props.f} id={props.id} />
    </SheetOf>
  );
}

export function FloatingPage() {
  const f = createFloating();
  void Storage.getItem(LAYOUT_KEY).then((json) => f.layout.set(parseLayout(json)));
  return (
    <View class="flex-1 bg-background">
      <PageScroll top={0}>
        <PageBody>
          <PageIntro summary={t("floating.intro")} />
          <Section title={t("floating.workspace")}>
            <Toolbar f={f} />
            <Workspace f={f} />
            <Body testID="floating-paint">{paintText(f.paint())}</Body>
            <Caption>{t("floating.workspace_note")}</Caption>
          </Section>
          <Columns>
            <Stack testID="floating-column-palettes">
              <Section title={t("floating.palettes")}>
                <Card class="gap-1">
                  {PALETTE_IDS.map((id) => (
                    <PositionLine f={f} id={id} />
                  ))}
                  <Caption testID="floating-front">{t("floating.front", { v: t(PALETTE_TITLE_KEY[frontId(f)]) })}</Caption>
                </Card>
              </Section>
            </Stack>
            <If when={opensWindows()}>
              <Stack testID="floating-column-windows">
                <Section title={t("floating.windows")}>
                  <Card>
                    <WindowSwitches f={f} />
                  </Card>
                </Section>
              </Stack>
            </If>
          </Columns>
        </PageBody>
      </PageScroll>
      <If when={f.sheet() !== null}>
        <SheetPanel f={f} id={f.sheet() ?? "Tools"} />
      </If>
      <If when={opensWindows()}>
        {PALETTE_IDS.map((id) => (
          <PoppedWindow f={f} id={id} />
        ))}
      </If>
    </View>
  );
}
