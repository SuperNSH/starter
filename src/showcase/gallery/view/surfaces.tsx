import { Scroll, signal, View } from "nsh";
import type { JSX, ViewRef } from "nsh";
import { t } from "nsh/i18n";
import type { DockAreaLayout } from "nsh/base";
import { CollapsibleSection, AccordionOf } from "../../../ui/Collapse";
import { CarouselOf } from "../../../ui/Carousel";
import { ResizablePanelOf, ResizablePanels } from "../../../ui/Resizable";
import { DockWorkspace } from "../../../ui/Dock";
import { ColorPickerOf } from "../../../ui/Color";
import { Field } from "../../../ui/Field";
import { EditorOf, DiffViewOf, MarkdownOf, RichEditorOf } from "../../../ui/Editor";
import { LinkOut } from "../../../ui/Link";
import { ScrollbarFor } from "../../../ui/Scrollbar";
import { DataTableOf, TableOf, column } from "../../../ui/Table";
import { PaginationOf } from "../../../ui/Pagination";
import { TreeOf, treeRow } from "../../../ui/Tree";
import { Card, Section } from "../../../ui/Layout";
import { Body, Muted } from "../../../ui/Text";
import { sectionTitle } from "./navigator";
import * as design from "../../../ui/Design";

const RICH_DOC = {
  type: "doc",
  content: [
    {
      type: "paragraph",
      content: [
        { type: "text", text: "Write something. " },
        { type: "text", marks: [{ type: "bold" }], text: "Bold works." },
      ],
    },
  ],
};

const SLIDES = ["gallery.surfaces.slide1", "gallery.surfaces.slide2", "gallery.surfaces.slide3"] as const;

function initialDock(): DockAreaLayout {
  return {
    center: {
      type: "split",
      axis: "horizontal",
      children: [
        { type: "tabs", panels: ["files"] },
        { type: "tabs", panels: ["editor"] },
      ],
      sizes: [200, null],
    },
  };
}

export function DataSection(): JSX.Element {
  const page = signal(2);
  const expanded = signal(["src"]);
  const selected = signal("src/ui");
  return (
    <Section title={sectionTitle("Data views")}>
      <View class="flex-col gap-4">
        <TableOf
          header={[t("gallery.surfaces.invoice"), t("gallery.surfaces.status"), t("gallery.surfaces.total")]}
          rows={[
            ["INV001", "Paid", "$120.00"],
            ["INV002", "Due", "$80.50"],
          ]}
        />
        <DataTableOf
          columns={[
            { ...column("symbol", t("gallery.surfaces.symbol"), 100), grow: 1 },
            { ...column("last", t("gallery.surfaces.last"), 100), grow: 1 },
            { ...column("change", t("gallery.surfaces.change"), 100), grow: 1 },
          ]}
          data={[
            { symbol: "AAPL", last: 231.5, change: 1.2 },
            { symbol: "MSFT", last: 412, change: -0.4 },
          ]}
          style={{ height: 110 }}
        />
        <TreeOf
          items={[treeRow("src", "src", [treeRow("src/ui", "ui"), treeRow("src/shell.rs", "shell.rs")])]}
          expanded={expanded}
          selected={selected}
        />
        <PaginationOf page={page} totalPages={12} />
        <Muted>{t("gallery.surfaces.page", { n: page() })}</Muted>
      </View>
    </Section>
  );
}

export function LinkSection(): JSX.Element {
  const rail = signal<ViewRef | null>(null);
  const lines = Array.from({ length: 30 }, (_, at) => at + 1);
  return (
    <Section title={sectionTitle("Link and scroll bar")}>
      <View class="flex-col gap-4">
        <LinkOut href="https://nsh.dev">{t("gallery.surfaces.docs_link")}</LinkOut>
        <View class="relative overflow-hidden rounded-(--radius-card) border border-border bg-card" style={{ height: design.showcase.frameHeight }}>
          <Scroll class="flex-1" ref={(node: ViewRef) => rail.set(node)}>
            <View class="flex-col gap-1 p-4">
              {lines.map((n) => (
                <Body>{t("gallery.surfaces.line", { n })}</Body>
              ))}
            </View>
          </Scroll>
          <View class="absolute top-0 right-0 bottom-0">
            <If when={rail()}>{(node) => <ScrollbarFor scroll={node()} name="Content" />}</If>
          </View>
        </View>
      </View>
    </Section>
  );
}

export function SurfacesSection(): JSX.Element {
  const openDetails = signal(true);
  const accordion = signal(["billing"]);
  const page = signal(0);
  const sizes = signal<number[]>([]);
  const rowSizes = signal<number[]>([]);
  const dock = signal<DockAreaLayout>(initialDock());
  const notes = signal("fn main() {}\n");
  return (
    <Section title={sectionTitle("Surfaces")}>
      <View class="flex-col gap-4">
        <Card>
          <Body>{t("gallery.surfaces.card")}</Body>
        </Card>
        <CollapsibleSection trigger={t("gallery.surfaces.details")} open={openDetails}>
          <View class="flex-col gap-1">
            <Body>{t("gallery.surfaces.reveal")}</Body>
            <Muted>{t("gallery.surfaces.reveal_note")}</Muted>
          </View>
        </CollapsibleSection>
        <AccordionOf
          entries={[
            { id: "shipping", title: t("gallery.stepper.shipping"), content: t("gallery.surfaces.shipping_note") },
            { id: "billing", title: t("gallery.surfaces.billing"), content: t("gallery.surfaces.billing_note") },
          ]}
          value={accordion}
        />
        <View style={{ height: design.showcase.frameHeight }}>
          <CarouselOf
            name="Gallery"
            pages={SLIDES.map((key) => <Body>{t(key)}</Body>)}
            page={page}
            class="size-full"
          />
        </View>
        <View style={{ height: 140 }} class="overflow-hidden rounded-(--radius-card) border border-border bg-card">
          <ResizablePanels axis="vertical" sizes={sizes}>
            <ResizablePanelOf>
              <View class="p-4"><Body>{t("gallery.surfaces.top_pane")}</Body></View>
            </ResizablePanelOf>
            <ResizablePanelOf>
              <View class="p-4"><Muted>{t("gallery.surfaces.drag")}</Muted></View>
            </ResizablePanelOf>
          </ResizablePanels>
        </View>
        <View style={{ height: design.showcase.frameHeight }} class="overflow-hidden rounded-(--radius-card) border border-border bg-card">
          <ResizablePanels axis="horizontal" sizes={rowSizes}>
            <ResizablePanelOf>
              <View class="p-4"><Body>{t("gallery.surfaces.leading_pane")}</Body></View>
            </ResizablePanelOf>
            <ResizablePanelOf>
              <View class="p-4"><Muted>{t("gallery.surfaces.drag")}</Muted></View>
            </ResizablePanelOf>
          </ResizablePanels>
        </View>
        <View style={{ height: 220 }} class="overflow-hidden rounded-(--radius-card) border border-border bg-card">
          <DockWorkspace
            panels={[
              { key: "files", title: t("gallery.surfaces.files"), content: "main.rs" },
              { key: "editor", title: t("gallery.surfaces.editor"), content: t("gallery.surfaces.workspace") },
            ]}
            layout={dock}
          />
        </View>
        <Field label={t("gallery.surfaces.notes")}>
          <View style={{ height: design.showcase.frameHeight }}>
            <EditorOf name="Notes" value={notes} language="rust" onChange={(next: string) => notes.set(next)} />
          </View>
        </Field>
        <RichEditorOf content={RICH_DOC} placeholder={t("gallery.surfaces.placeholder")} />
        <DiffViewOf oldValue={"fn main() {}\n"} newValue={"fn main() {\n    println!(\"hi\");\n}\n"} />
        <MarkdownOf markdown={"# Notes\n\nA **document** with `code`, rendered natively."} />
      </View>
    </Section>
  );
}
