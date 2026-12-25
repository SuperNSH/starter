import { DiffView, Editor, RichEditor, TextView } from "nsh/base";
import type { JSX, Signal, ViewStyle } from "nsh";
import type { DiffLayout, DiffStats, DiffViewClasses, EditorRef, EditorSelection, RichEditorProps, TextViewClasses, TextViewLinks } from "nsh/base";
import * as design from "./Design";
import { classes } from "./Style";

export interface EditorOfProps {
  name?: string | null;
  value: Signal<string>;
  onChange?: (next: string) => void;
  language: string;
  testID?: string;
  inset?: boolean;
  lineNumbers?: boolean;
  minRows?: number;
  maxRows?: number;
  ref?: (editor: EditorRef) => void;
  onSelectionChange?: (selections: EditorSelection[]) => void;
}

const EDITOR_CLASS = "border border-border bg-card text-card-foreground";

export function EditorOf(props: EditorOfProps): JSX.Element {
  return (
    <Editor
      ref={props.ref}
      accessibilityLabel={props.name ?? undefined}
      value={props.value()}
      onChange={(e) => {
        if (props.onChange) props.onChange(e.value);
        else props.value.set(e.value);
      }}
      onSelectionChange={(e) => props.onSelectionChange?.(e.selections)}
      language={props.language}
      lineNumbers={props.lineNumbers ?? true}
      softWrap
      minRows={props.minRows}
      maxRows={props.maxRows}
      fontSize={design.font.body}
      testID={props.testID}
      class={classes(props.inset ? "rounded-(--radius-card-inner)" : "flex-1 rounded-(--radius-card)", EDITOR_CLASS)}
    />
  );
}

export interface DiffViewOfProps {
  oldValue: string;
  newValue: string;
  layout?: DiffLayout;
  language?: string;
  style?: ViewStyle;
  onStatsChange?: (stats: DiffStats) => void;
  testID?: string;
}

const DIFF_CLASSES: DiffViewClasses = {
  side: "bg-card rounded-(--radius-card) border border-border overflow-hidden",
  line: "px-3 text-sm text-card-foreground",
  lineAdded: "text-success bg-success/10",
  lineDeleted: "text-destructive bg-destructive/10",
};

export function DiffViewOf(props: DiffViewOfProps): JSX.Element {
  return (
    <DiffView
      oldValue={props.oldValue}
      newValue={props.newValue}
      layout={props.layout ?? "unified"}
      language={props.language}
      style={props.style}
      onStatsChange={(e) => props.onStatsChange?.(e.stats)}
      lineNumbers
      classes={DIFF_CLASSES}
      fontSize={design.font.body}
      testID={props.testID}
      class="text-card-foreground"
    />
  );
}

export interface MarkdownOfProps {
  markdown: string;
  links?: TextViewLinks;
  onLinkPress?: (url: string) => void;
  testID?: string;
}

const MARKDOWN_CLASSES: TextViewClasses = {
  heading1: "text-xl font-semibold text-foreground",
  heading2: "text-base font-semibold text-foreground",
  code: "font-mono rounded-(--radius-chip) bg-muted px-1 text-xs",
  codeBlock: "rounded-(--radius-control) bg-muted p-3",
  codeBlockCode: "p-0",
  table: "rounded-(--radius-control) overflow-hidden",
  link: "text-foreground underline",
};

export function MarkdownOf(props: MarkdownOfProps): JSX.Element {
  return (
    <TextView
      markdown={props.markdown}
      selectable
      classes={MARKDOWN_CLASSES}
      links={props.links}
      onLinkPress={(e) => props.onLinkPress?.(e.url)}
      testID={props.testID}
      class="flex-col gap-3 text-sm text-foreground"
    />
  );
}

export function RichEditorOf(props: RichEditorProps): JSX.Element {
  return (
    <RichEditor
      {...props}
      classes={{ root: "bg-card text-card-foreground", content: "text-sm", placeholder: "text-placeholder" }}
      class="rounded-(--radius-card) border border-input bg-card p-3"
      style={{ minHeight: design.height.editor }}
    />
  );
}

