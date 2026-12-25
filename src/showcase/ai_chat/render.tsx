import { Clipboard, Scroll, Text, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../ui/Button";
import { notify } from "../../ui/Toast";
import { Caption, Muted, monoFamily } from "../../ui/Text";
import { Stage } from "../../ui/Layout";
import { classes } from "../../ui/Style";
import type { Block, Span } from "./markdown";

function Line(props: { spans: Span[]; class?: string }): JSX.Element {
  return (
    <Text class={classes("text-foreground", props.class)}>
      {props.spans.map((span) => (
        <Text
          class={classes(span.style.bold && "font-semibold", span.style.code && "bg-muted text-foreground")}
          style={{ fontStyle: span.style.italic ? "italic" : "normal", fontFamily: span.style.code ? monoFamily() : undefined }}
        >
          {span.text}
        </Text>
      ))}
    </Text>
  );
}

function ListBlock(props: { marks: string[]; items: Span[][] }): JSX.Element {
  return (
    <View class="gap-1">
      {props.items.map((item, at) => (
        <View class="flex-row gap-2">
          <Muted class="min-w-4">{props.marks[at]}</Muted>
          <Line spans={item} class="text-sm flex-1" />
        </View>
      ))}
    </View>
  );
}

function CodeCard(props: { lang: string; code: string }): JSX.Element {
  const label = props.lang === "" ? t("ai_chat.code") : props.lang;
  return (
    <Stage testID="ai_chat-code-block">
      <View class="flex-row items-center justify-between pl-3 pr-1 py-1 border-b border-border">
        <Caption style={{ fontFamily: monoFamily() }}>{label}</Caption>
        <Button
          variant="ghost"
          size="small"
          name={t("ai_chat.copy_code")}
          onPress={() => {
            void Clipboard.writeText(props.code);
            notify(t("ai_chat.code_copied"));
          }}
        >
          {t("ai_chat.copy_code")}
        </Button>
      </View>
      <Scroll horizontal>
        <Text class="p-3 text-xs text-foreground" style={{ fontFamily: monoFamily() }}>
          {props.code}
        </Text>
      </Scroll>
    </Stage>
  );
}

function BlockView(props: { block: Block }): JSX.Element {
  const block = props.block;
  if (block.kind === "heading") {
    const size = block.level === 1 ? "text-lg" : block.level === 2 ? "text-base" : "text-sm";
    return <Line spans={block.spans} class={classes("font-semibold pt-1", size)} />;
  }
  if (block.kind === "paragraph") return <Line spans={block.spans} class="text-sm" />;
  if (block.kind === "bullets") return <ListBlock marks={block.items.map(() => "•")} items={block.items} />;
  if (block.kind === "numbered") {
    return <ListBlock marks={block.items.map((_, at) => `${block.start + at}.`)} items={block.items} />;
  }
  return <CodeCard lang={block.lang} code={block.code} />;
}

export function Blocks(props: { blocks: Block[] }): JSX.Element {
  return <View class="gap-2">{props.blocks.map((block) => <BlockView block={block} />)}</View>;
}
