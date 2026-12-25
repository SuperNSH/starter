import { Button, ChoiceButton } from "../../ui/Button";
import { GlassIconButton } from "../../ui/GlassButton";
import { MINUS, PLUS } from "../../ui/Icons";
import { Card, Section } from "../../ui/Layout";
import { TextField } from "../../ui/Field";
import { EmptyState } from "../../ui/States";
import { SwatchButton } from "../../ui/Swatches";
import { classes } from "../../ui/Style";
import { Caption } from "../../ui/Text";
import { computed, effect, platform, signal, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { keyOf } from "./model";
import type { Change, Item } from "./model";
import { TOOLS } from "./session";
import type { Multiuser } from "./state";
import { kindName, objectTint, toolName } from "./labels";

const TOOL_NAMES = ["Select tool", "Move tool", "Note tool", "Rect tool", "Ellipse tool", "Pen tool", "Connect tool", "Delete tool"];
const COLOR_NAMES = ["Color 1", "Color 2", "Color 3", "Color 4", "Color 5"];

export function ToolBar(props: { state: Multiuser }): JSX.Element {
  const { session, rev, changed } = props.state;
  const tool = computed(() => {
    rev();
    return session.tool;
  });
  const depth = computed(() => {
    rev();
    return session.undoDepth();
  });
  const zoomBy = (factor: number): void => {
    session.zoom = Math.min(2, Math.max(0.4, session.zoom * factor));
    changed();
  };
  return (
    <View class="flex-row flex-wrap items-center gap-2">
      {TOOLS.map((kind, at) => (
        <ChoiceButton
          name={TOOL_NAMES[at]}
          selected={tool() === kind}
          onPress={() => {
            session.tool = kind;
            changed();
          }}
        >
          {toolName(kind)}
        </ChoiceButton>
      ))}
      <View class={classes("flex-row items-center gap-2", platform.desktop ? "ml-auto" : undefined)}>
        <Button
          variant="outline"
          size="small"
          name="Undo"
          disabled={depth() === 0}
          onPress={() => {
            session.undo();
            changed();
          }}
        >
          {`${t("multiuser.undo")} (${depth()})`}
        </Button>
        <GlassIconButton size="small" material="regular" svg={MINUS} name="Zoom out" onPress={() => zoomBy(0.8)} />
        <GlassIconButton size="small" material="regular" svg={PLUS} name="Zoom in" onPress={() => zoomBy(1.25)} />
        <Button
          variant="outline"
          size="small"
          onPress={() => {
            session.follow = null;
            session.camera = [0, 0];
            session.zoom = 0.8;
            changed();
          }}
        >
          {t("multiuser.reset_view")}
        </Button>
      </View>
    </View>
  );
}

function itemLabel(i: Item): string {
  return i.text === "" ? kindName(i.kind) : `${kindName(i.kind)} “${i.text}”`;
}

export function StatusLines(props: { state: Multiuser }): JSX.Element {
  const { session, rev } = props.state;
  const line = computed(() => {
    rev();
    const [x, y] = session.camera;
    return t("multiuser.status", {
      count: session.me().items().length,
      tool: toolName(session.tool),
      x: Math.round(x),
      y: Math.round(y),
      zoom: Math.round(session.zoom * 100),
    });
  });
  const selection = computed(() => {
    rev();
    const item = session.selected === null ? null : session.me().item(session.selected);
    if (!item) return t("multiuser.selected_none");
    return t("multiuser.selected", { item: itemLabel(item), x: Math.round(item.pos[0]), y: Math.round(item.pos[1]) });
  });
  const notice = computed(() => {
    rev();
    return session.notice === "not_undone" ? t("multiuser.not_undone") : "";
  });
  return (
    <View class="flex-col gap-1">
      <Caption testID="mu-status">{line()}</Caption>
      <Caption testID="mu-selection">{selection()}</Caption>
      <Caption testID="mu-notice">{notice()}</Caption>
    </View>
  );
}

export function Inspector(props: { state: Multiuser }): JSX.Element {
  const { session, rev, changed } = props.state;
  const selected = computed(() => {
    rev();
    return session.selected === null ? null : session.me().item(session.selected);
  });
  const draft = signal("");
  let shown: string | null = null;
  effect(() => {
    const item = selected();
    const key = item ? keyOf(item.id) : null;
    if (key !== shown) {
      shown = key;
      draft.set(item?.text ?? "");
    }
  });
  const edit = (change: Change): void => {
    const item = selected();
    if (!item) return;
    session.act(item.id, change);
    changed();
  };
  const resize = (factor: number): void => {
    const item = selected();
    if (item) edit({ tag: "set", field: { tag: "size", w: item.size[0] * factor, h: item.size[1] * factor } });
  };
  return (
    <View>
      {selected() ? (
        <Section title={t("multiuser.inspector.title")}>
          <Card testID="mu-inspector">
            {selected()?.kind === "note" ? (
              <View class="flex-row flex-wrap items-center gap-2">
                <TextField
                  placeholder={t("multiuser.inspector.note_text")}
                  testID="mu-note-text"
                  value={draft()}
                  onChange={(v: string) => draft.set(v)}
                  class="flex-1 min-w-[160px]"
                />
                <Button variant="secondary" size="small" onPress={() => edit({ tag: "set", field: { tag: "text", text: draft() } })}>
                  {t("multiuser.inspector.apply")}
                </Button>
              </View>
            ) : null}
            <View class="flex-row flex-wrap items-center gap-2">
              {COLOR_NAMES.map((name, c) => (
                <SwatchButton
                  name={name}
                  selected={selected()?.color === c}
                  color={objectTint(c)}
                  onPress={() => edit({ tag: "set", field: { tag: "color", color: c } })}
                />
              ))}
              <View class="flex-1" />
              <Button variant="outline" size="small" onPress={() => resize(0.8)}>{t("multiuser.inspector.smaller")}</Button>
              <Button variant="outline" size="small" onPress={() => resize(1.25)}>{t("multiuser.inspector.larger")}</Button>
              <Button
                variant="danger"
                size="small"
                name="Delete selected"
                onPress={() => {
                  edit({ tag: "set", field: { tag: "deleted", deleted: true } });
                  session.selected = null;
                  changed();
                }}
              >
                {t("multiuser.inspector.delete")}
              </Button>
            </View>
          </Card>
        </Section>
      ) : (
        <EmptyState title={t("multiuser.inspector.empty")} />
      )}
    </View>
  );
}
