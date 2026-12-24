import { DiffView, Editor, RichEditor, TextView } from "nsh/base";
import type { JSX, Signal } from "nsh";
import type { DiffViewClasses, RichEditorProps, TextViewClasses } from "nsh/base";
import * as design from "./Design";

export interface EditorOfProps {
  name?: string | null;
  value: Signal<string>;
  onChange?: (next: string) => void;
  language: string;
  testID?: string;
}

export function EditorOf(props: EditorOfProps): JSX.Element {
  return (
    <Editor
      accessibilityLabel={props.name ?? undefined}
      value={props.value()}
      onChange={(e) => {
        if (props.onChange) props.onChange(e.value);
        else props.value.set(e.value);
      }}
      language={props.language}
      lineNumbers
      softWrap
      fontSize={design.font.code}
      testID={props.testID}
      class="flex-1 rounded-(--radius-card) border border-border bg-card text-card-foreground"
    />
  );
}

export interface DiffViewOfProps {
  oldValue: string;
  newValue: string;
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
      layout="unified"
      lineNumbers
      classes={DIFF_CLASSES}
      fontSize={design.font.code}
      testID={props.testID}
      class="text-card-foreground"
    />
  );
}

export interface MarkdownOfProps {
  markdown: string;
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
      testID={props.testID}
      class="flex-col gap-3 text-sm text-foreground"
    />
  );
}

export function RichEditorOf(props: RichEditorProps): JSX.Element {
  return (
    <RichEditor
      {...props}
      classes={{ root: "bg-card text-card-foreground", content: "text-sm leading-relaxed", placeholder: "text-placeholder" }}
      class="rounded-(--radius-card) border border-input bg-card p-3"
      style={{ minHeight: design.height.richEditor }}
    />
  );
}

