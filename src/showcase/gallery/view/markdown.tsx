import { signal, View } from "nsh";
import type { JSX } from "nsh";
import { TextView } from "nsh/base";
import type { TextViewClasses } from "nsh/base";
import { t } from "nsh/i18n";
import { Button } from "../../../ui/Button";
import { MultilineField } from "../../../ui/Field";
import { Section } from "../../../ui/Layout";
import { Muted } from "../../../ui/Text";
import { sectionTitle } from "./navigator";

export const SAMPLE = "# Release notes\n\nVersion **2.4** brings *faster* lists and a new `list` cache. Read the [NSH docs](https://nsh.dev) for details.\n\n## Highlights\n\n- Recycled rows keep their state by id\n- Native layout, no JS per frame\n- Works on phones and desktops\n\n1. Update the crate\n2. Run the tests\n\n> Measure before you cache.\n\n```rust\nlet rows = list(count, row);\n```\n\n| Platform | Status |\n|---|---|\n| iOS | Shipped |\n| Android | Beta |\n\n---\n\nThanks to everyone who filed issues.";

const CLASSES: TextViewClasses = {
  heading1: "text-xl font-semibold text-foreground",
  heading2: "text-base font-semibold text-foreground",
  code: "font-mono rounded-(--radius-chip) bg-muted px-1 text-xs",
  codeBlock: "rounded-(--radius-control) bg-muted p-3",
  codeBlockCode: "p-0",
  table: "rounded-(--radius-control) overflow-hidden",
  link: "text-foreground underline",
};

export function MarkdownSection(): JSX.Element {
  const text = signal(SAMPLE);
  const edits = signal(0);
  return (
    <Section title={sectionTitle("Markdown")}>
      <View class="flex-col gap-3">
        <MultilineField
          value={text()}
          onChange={(next: string) => {
            text.set(next);
            edits.update((n) => n + 1);
          }}
          placeholder={t("gallery.markdown.placeholder")}
          testID="markdown-source"
        />
        <Button variant="outline" size="small" class="self-start" name="Reset the sample" onPress={() => text.set(SAMPLE)}>
          {t("gallery.markdown.reset")}
        </Button>
        <View testID="markdown-preview">
          <TextView markdown={text()} selectable links="open" classes={CLASSES} testID="markdown-view" class="flex-col gap-3 text-sm text-foreground" />
        </View>
        <Muted>{t("gallery.markdown.edits", { n: edits() })}</Muted>
      </View>
    </Section>
  );
}
