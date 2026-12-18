import { signal, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../../ui/Button";
import { TextField } from "../../../ui/Field";
import { EditorOf } from "../../../ui/Editor";
import { Section } from "../../../ui/Layout";
import { Muted } from "../../../ui/Text";

export const LARGE_LINES = 10000;

export function largeText(): string {
  return Array.from({ length: LARGE_LINES }, (_, at) => `line ${at + 1}`).join("\n");
}

export function goToLine(text: string, line: number): { line: number; text: string } | null {
  const lines = text.split("\n");
  if (!(line >= 1 && line <= lines.length)) return null;
  return { line, text: lines[line - 1] };
}

export function CodeEditorSection(): JSX.Element {
  const source = signal(largeText());
  const target = signal("");
  const caret = signal(1);
  const parsed = () => Number.parseInt(target(), 10);
  return (
    <Section title={t("gallery.code_editor.title")}>
      <View class="flex-col gap-3">
        <View class="flex-row items-center gap-2">
          <View class="flex-1">
            <TextField
              value={target()}
              onChange={(next: string) => target.set(next)}
              placeholder={t("gallery.code_editor.line")}
              testID="editor-line"
            />
          </View>
          <Button
            variant="outline"
            size="small"
            name="Go to line"
            onPress={() => caret.set(parsed())}
          >
            {t("gallery.code_editor.go")}
          </Button>
        </View>
        <View style={{ height: 280 }} class="rounded-(--radius) border border-border">
          <EditorOf name="Large file" value={source} language="text" onChange={(next: string) => source.set(next)} testID="large-editor" />
        </View>
        <Muted>{t("gallery.code_editor.lines", { n: LARGE_LINES })}</Muted>
        <Muted>
          {goToLine(source(), caret()) === null
            ? t("gallery.code_editor.no_line", { entry: caret(), count: LARGE_LINES })
            : t("gallery.code_editor.caret", { line: caret(), column: 1, lines: LARGE_LINES })}
        </Muted>
      </View>
    </Section>
  );
}
