import { Text, View, computed, token } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../ui/Button";
import { TextField } from "../../ui/Field";
import { Label, Muted } from "../../ui/Text";
import type { Stage } from "./state";
import { frost } from "../../ui/Glass";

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
    <View testID="ic-editor" class="flex-col gap-2 rounded-lg border border-border p-3 shadow-md" style={{ ...frost(token("card")), width: props.width() }}>
      <View class="flex-row items-center justify-between gap-2">
        <Text testID="ic-selected" class="text-sm font-medium text-foreground">
          {heading()}
        </Text>
        <Button variant="ghost" size="small" name="Delete the selected notes" onPress={() => stage.deleteSelection()}>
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
    <View class="rounded-lg border border-border px-3 py-1.5 shadow-md" style={frost(token("card"))}>
      <Muted>{t("infinite_canvas.hint")}</Muted>
    </View>
  );
}
