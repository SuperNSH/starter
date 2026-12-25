import { Clipboard, effect, signal, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../../ui/Button";
import { MarkdownOf } from "../../../ui/Editor";
import { Section } from "../../../ui/Layout";
import { Muted } from "../../../ui/Text";
import { notify } from "../../../ui/Toast";

export function splitBlocks(text: string): string[] {
  const blocks: string[] = [];
  let current: string[] = [];
  let fenced = false;
  for (const line of text.split("\n")) {
    if (line.trimStart().startsWith("```")) fenced = !fenced;
    if (line.trim() === "" && !fenced) {
      if (current.length > 0) blocks.push(current.join("\n"));
      current = [];
    } else {
      current.push(line);
    }
  }
  if (current.length > 0) blocks.push(current.join("\n"));
  return blocks;
}

export function chunkLen(seed: number): number {
  return 5 + ((seed * 7919) % 15);
}

const DOCUMENT = `Streaming text arrives in pieces.

Each block fades in as it is written.

\`\`\`
fenced code keeps its blank lines

even inside a fence
\`\`\`

The last block is the one being written.`;

export function StreamSection(): JSX.Element {
  const shown = signal(0);
  const running = signal(false);
  effect(() => {
    if (!running()) return;
    const id = setInterval(() => {
      const next = Math.min(shown() + chunkLen(shown()), DOCUMENT.length);
      shown.set(next);
      if (next >= DOCUMENT.length) running.set(false);
    }, 80);
    return () => clearInterval(id);
  });
  const text = () => DOCUMENT.slice(0, shown());
  const blocks = () => splitBlocks(text());
  const copy = (block: string) => {
    Clipboard.writeText(block);
    notify(t("gallery.surfaces.copied"));
  };
  return (
    <Section title={t("gallery.stream.title")}>
      <View class="flex-col gap-3" testID="stream-document">
        <Each of={blocks()} key="index">
          {(block, at) => (
            <View class="flex-row items-start gap-2" testID={`stream-block-${at()}`} style={{ opacity: running() && at() === blocks().length - 1 ? 0.6 : 1 }}>
              <View class="flex-1">
                <MarkdownOf markdown={block()} />
              </View>
              <Button variant="ghost" size="small" name={`Copy block ${at() + 1}`} onPress={() => copy(block())}>
                {t("gallery.stream.copy")}
              </Button>
            </View>
          )}
        </Each>
        <View class="flex-row gap-2">
          <Button variant="primary" size="small" name="Stream the text" disabled={running()} onPress={() => { shown.set(0); running.set(true); }}>
            {t("gallery.stream.start")}
          </Button>
          <Button variant="ghost" size="small" name="Stop the stream" disabled={!running()} onPress={() => running.set(false)}>
            {t("gallery.stream.stop")}
          </Button>
        </View>
        <Muted>{t("gallery.stream.progress", { done: shown(), total: DOCUMENT.length })}</Muted>
      </View>
    </Section>
  );
}
