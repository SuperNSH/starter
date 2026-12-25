import { platform, signal, View } from "nsh";
import type { JSX } from "nsh";
import type { EditorPosition, EditorRef } from "nsh/base";
import { t } from "nsh/i18n";
import { Button } from "../../../ui/Button";
import { TextField } from "../../../ui/Field";
import { EditorOf } from "../../../ui/Editor";
import { Section } from "../../../ui/Layout";
import { Muted } from "../../../ui/Text";
import * as design from "../../../ui/Design";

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
  const caret = signal<EditorPosition>({ line: 0, column: 0 });
  const missing = signal<number | null>(null);
  let editor: EditorRef | null = null;
  const parsed = () => Number.parseInt(target(), 10);
  const lineCount = () => source().split("\n").length;
  const go = () => {
    if (goToLine(source(), parsed()) === null) {
      missing.set(parsed());
      return;
    }
    const start = { line: parsed() - 1, column: 0 };
    missing.set(null);
    caret.set(start);
    editor?.setSelections([{ anchor: start, head: start }]);
    if (platform.desktop) editor?.focus();
  };
  return (
    <Section title={t("gallery.code_editor.title")}>
      <View class="flex-col gap-3">
        <View class="flex-row items-center gap-2">
          <View style={{ width: design.layout.fieldMin }}>
            <TextField
              value={target()}
              onChange={(next: string) => target.set(next)}
              placeholder={t("gallery.code_editor.line")}
              testID="editor-line"
            />
          </View>
          <Button
            variant="outline"
            name="Go to line"
            disabled={Number.isNaN(parsed())}
            onPress={go}
          >
            {t("gallery.code_editor.go")}
          </Button>
        </View>
        <View style={{ height: 280 }}>
          <EditorOf
            name="Large file"
            value={source}
            language="text"
            onChange={(next: string) => source.set(next)}
            ref={(node: EditorRef) => {
              editor = node;
            }}
            onSelectionChange={(selections) => {
              missing.set(null);
              caret.set(selections[selections.length - 1].head);
            }}
            testID="large-editor"
          />
        </View>
        <Muted>{t("gallery.code_editor.lines", { n: lineCount() })}</Muted>
        <Muted>
          {missing() === null
            ? t("gallery.code_editor.caret", { line: caret().line + 1, column: caret().column + 1, lines: lineCount() })
            : t("gallery.code_editor.no_line", { entry: missing() ?? 0, count: lineCount() })}
        </Muted>
      </View>
    </Section>
  );
}
