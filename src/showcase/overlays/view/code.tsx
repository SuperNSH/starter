import type { DiffLayout, DiffStats } from "nsh/base";
import { platform, View, signal } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { DiffViewOf, EditorOf, MarkdownOf } from "../../../ui/Editor";
import { Segmented } from "../../../ui/Segmented";
import * as design from "../../../ui/Design";
import { sayOf, sayWith, readSaid, type Said } from "../said";
import { Row, SaidLine, StatusLine } from "./common";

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
  const source = signal(SAMPLE);
  const changes = signal(0);
  return (
    <View class="flex-col gap-3">
      <EditorOf
        name="Sample editor"
        language="rust"
        value={source}
        onChange={(next) => {
          source.set(next);
          changes.set(changes() + 1);
        }}
        inset
        lineNumbers={false}
        minRows={6}
        maxRows={12}
      />
      <StatusLine>{readSaid(sayWith("overlays.editor.edits", String(changes())))}</StatusLine>
    </View>
  );
}

function statsText(stats: DiffStats | null): string {
  if (stats === null) return "—";
  return t("overlays.diff.stats", { added: stats.added, deleted: stats.deleted, hunks: stats.hunks });
}

export function DiffSection(): JSX.Element {
  const layout = signal<DiffLayout>(platform.desktop ? "split" : "unified");
  const stats = signal<DiffStats | null>(null);
  return (
    <View class="flex-col gap-3">
      <Row>
        <Segmented
          testID="overlays-diff-layout"
          options={[
            { value: "split", label: t("overlays.diff.split") },
            { value: "unified", label: t("overlays.diff.unified") },
          ]}
          selected={layout}
          onSelect={(next) => layout.set(next as DiffLayout)}
        />
        <StatusLine>{statsText(stats())}</StatusLine>
      </Row>
      <DiffViewOf
        oldValue={SAMPLE}
        newValue={SAMPLE_EDITED}
        language="rust"
        layout={layout()}
        style={{ height: 240 }}
        onStatsChange={(next) => stats.set(next)}
      />
    </View>
  );
}

export function TextSection(): JSX.Element {
  const lastLink = signal<Said>(sayOf("overlays.text_view.none"));
  return (
    <View class="flex-col gap-3" style={{ maxWidth: design.layout.textMax }}>
      <MarkdownOf markdown={LONG_DOCUMENT} onLinkPress={(url) => lastLink.set(sayWith("overlays.text_view.link", url))} />
      <SaidLine note={lastLink} />
    </View>
  );
}
