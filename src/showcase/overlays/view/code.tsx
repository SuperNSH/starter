import { DiffView, Editor, TextView } from "nsh/base";
import type { DiffLayout, DiffStats } from "nsh/base";
import { Text, View, signal, token } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../../ui/Button";
import { monoFamily } from "../../../ui/Text";
import { withAlpha } from "../../../ui/Tokens";
import { sayOf, sayWith, readSaid, type Said } from "../said";
import { Caption, SaidLine, StatusLine } from "./common";
import * as design from "../../../ui/Design";

const SAMPLE = [
  "// The pipeline's retry policy.",
  "pub fn retries(plan: &Plan) -> usize {",
  "    match plan.kind {",
  "        Kind::Interactive => 0,",
  "        Kind::Nightly => 3,",
  "    }",
  "}",
].join("\n");

const SAMPLE_EDITED = [
  "// The pipeline's retry policy.",
  "pub fn retries(plan: &Plan) -> usize {",
  "    if plan.disabled {",
  "        return 0;",
  "    }",
  "    match plan.kind {",
  "        Kind::Interactive => 1,",
  "        Kind::Nightly => 3,",
  "    }",
  "}",
].join("\n");

const LONG_DOCUMENT = [
  "# Style guide",
  "",
  "This document exercises the text view: **bold**, *emphasis*, `inline",
  "code`, [a link](https://example.com/style), and a list.",
  "",
  "## Writing",
  "",
  "1. Name the object.",
  "2. Say the consequence.",
  "3. Offer the way back.",
  "",
  "- [x] Ship the dialog",
  "- [ ] Review the diff",
  "",
  "> A rule with one decision per line reads faster than a paragraph.",
  "",
  "```rust",
  "let theme = Theme::of(tokens);",
  "```",
  "",
  "| Surface | Token |",
  "| --- | --- |",
  "| Popup | `popover` |",
  "| Card | `card` |",
  "",
  "> [!NOTE]",
  "> Alerts come from GitHub's Markdown, and this one is styled through the",
  "> alert note part.",
  "",
].join("\n");

export function EditorSection(): JSX.Element {
  const changes = signal(0);
  return (
    <View class="flex-col gap-3">
      <Editor
        language="rust"
        defaultValue={SAMPLE}
        softWrap
        minRows={6}
        maxRows={12}
        accessibilityLabel="Sample editor"
        class="rounded-(--radius) border border-border bg-card"
        onChange={() => changes.set(changes() + 1)}
      />
      <StatusLine>{readSaid(sayWith("overlays.editor.edits", String(changes())))}</StatusLine>
      <Caption note="overlays.editor.note" />
    </View>
  );
}

function statsText(stats: DiffStats | null): string {
  if (stats === null) return "—";
  return t("overlays.diff.stats", { added: stats.added, deleted: stats.deleted, hunks: stats.hunks });
}

export function DiffSection(): JSX.Element {
  const layout = signal<DiffLayout>("split");
  const stats = signal<DiffStats | null>(null);
  return (
    <View class="flex-col gap-3">
      <View class="flex-row gap-2">
        <Button variant={layout() === "split" ? "primary" : "outline"} onPress={() => layout.set("split")}>
          {t("overlays.diff.split")}
        </Button>
        <Button variant={layout() === "unified" ? "primary" : "outline"} onPress={() => layout.set("unified")}>
          {t("overlays.diff.unified")}
        </Button>
      </View>
      <DiffView
        oldValue={SAMPLE}
        newValue={SAMPLE_EDITED}
        language="rust"
        layout={layout()}
        lineHeight={20}
        style={{ height: 240 }}
        onStatsChange={(e) => stats.set(e.stats)}
      />
      <StatusLine>{statsText(stats())}</StatusLine>
      <Caption note="overlays.diff.note" />
    </View>
  );
}

export function TextSection(): JSX.Element {
  const lastLink = signal<Said>(sayOf("overlays.text_view.none"));
  return (
    <View class="flex-col gap-3">
      <TextView
        markdown={LONG_DOCUMENT}
        selectable
        classes={{
          heading1: "text-xl font-bold",
          heading2: "text-lg font-semibold",
          code: "font-mono text-xs",
          blockquote: "border-l-2 pl-3",
          link: "underline",
        }}
        styles={{
          heading1: { color: token("foreground") },
          heading2: { color: token("foreground") },
          codeBlock: {
            borderWidth: design.border.hairline,
            borderColor: token("border"),
            backgroundColor: withAlpha(token("muted"), design.demo.mutedPane),
          },
          blockquote: { borderColor: token("primary") },
        }}
        onLinkPress={(e) => lastLink.set(sayWith("overlays.text_view.link", e.url))}
      />
      <SaidLine note={lastLink} />
      <Caption note="overlays.text_view.note" />
    </View>
  );
}
