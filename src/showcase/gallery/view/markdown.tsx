import { signal, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../../ui/Button";
import { Columns, Stack } from "../../../ui/Columns";
import { MarkdownOf } from "../../../ui/Editor";
import { MultilineField } from "../../../ui/Field";
import { Section } from "../../../ui/Layout";
import { Muted } from "../../../ui/Text";
import { sectionTitle } from "./navigator";

export const SAMPLE = "# Release notes\n\nVersion **2.4** brings *faster* lists and a new `list` cache. Read the [NSH docs](https://nsh.dev) for details.\n\n## Highlights\n\n- Recycled rows keep their state by id\n- Native layout, no JS per frame\n- Works on phones and desktops\n\n1. Update the crate\n2. Run the tests\n\n> Measure before you cache.\n\n```rust\nlet rows = list(count, row);\n```\n\n| Platform | Status |\n|---|---|\n| iOS | Shipped |\n| Android | Beta |\n\n---\n\nThanks to everyone who filed issues.";

export function MarkdownSection(): JSX.Element {
  const text = signal(SAMPLE);
  const edits = signal(0);
  return (
    <Section title={sectionTitle("Markdown")}>
      <Columns>
        <Stack class="gap-3">
          <MultilineField
            value={text()}
            onChange={(next: string) => {
              text.set(next);
              edits.update((n) => n + 1);
            }}
            placeholder={t("gallery.markdown.placeholder")}
            testID="markdown-source"
          />
          <Button variant="outline" size="small" class="self-start" name="Reset the sample" disabled={text() === SAMPLE} onPress={() => text.set(SAMPLE)}>
            {t("gallery.markdown.reset")}
          </Button>
          <Muted>{t("gallery.markdown.edits", { n: edits() })}</Muted>
        </Stack>
        <View class="w-full min-w-0" testID="markdown-preview">
          <MarkdownOf markdown={text()} links="open" testID="markdown-view" />
        </View>
      </Columns>
    </Section>
  );
}
