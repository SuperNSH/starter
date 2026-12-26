import { View, computed } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../ui/Button";
import { TextField } from "../../ui/Field";
import { Caption, Label, RowLabel } from "../../ui/Text";
import type { Stage } from "./state";
import { popoverGround } from "../../ui/Glass";
import { GlassPanel } from "../../ui/LiquidGlass";
import * as design from "../../ui/Design";

export function Editor(props: { stage: Stage; width: () => number }): JSX.Element {
  const stage = props.stage;
  const one = computed<number | null>(() => {
    const s = stage.selection();
    return s.length === 1 ? (s[0] ?? null) : null;
  });
  const heading = (): string => {
    const id = one();
    return id !== null ? t("infinite_canvas.note_number", { n: id + 1 }) : t("infinite_canvas.notes_selected", { n: stage.selection().length });
  };
  const title = (): string => {
    const id = one();
    return id === null ? "" : (stage.board().get(id)?.title ?? "");
  };
  return (
    <View testID="ic-editor" class="flex-col gap-2 rounded-(--radius-overlay) border border-border p-3 shadow-overlay" style={[popoverGround(), { width: props.width() }]}>
      <GlassPanel surface="popover" radius={design.radius.overlay} />
      <View class="flex-row items-center justify-between gap-2">
        <RowLabel testID="ic-selected">{heading()}</RowLabel>
        <Button variant="danger" size="small" name="Delete the selected notes" onPress={() => stage.deleteSelection()}>
          {t("infinite_canvas.delete")}
        </Button>
      </View>
      <If when={one() !== null}>
        <View class="flex-col gap-1">
          <Label>{t("infinite_canvas.title")}</Label>
          <TextField testID="ic-title" value={title()} placeholder={t("infinite_canvas.note_title")} onChange={(v) => stage.renameSelected(v)} />
        </View>
      </If>
    </View>
  );
}

export function Hint(): JSX.Element {
  return (
    <View class="min-w-0 shrink rounded-(--radius-overlay) border border-border px-3 py-2 shadow-overlay" style={popoverGround()}>
      <GlassPanel surface="popover" radius={design.radius.overlay} />
      <Caption>{t("infinite_canvas.hint")}</Caption>
    </View>
  );
}
