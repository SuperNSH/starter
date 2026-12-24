import { Text, View, cleanup, computed, token } from "nsh";
import type { Accessor } from "nsh";
import { t } from "nsh/i18n";
import { Button, focusRing } from "../../ui/Button";
import { SwitchRow } from "../../ui/Controls";
import { Muted } from "../../ui/Text";
import { Divider, Section } from "../../ui/Layout";
import { LIMIT, current, jump, numberOf } from "./history";
import type { History } from "./history";
import { IDENTITY, isIdentity, summary } from "./adjust";
import { SliderRow } from "./widgets";
import { OPEN_MAX, SAMPLE } from "./state";
import type { Editor } from "./state";
import { Bitmap } from "starter-media";
import { decodeImage } from "./pixels";
import { chooseExportPath, copyText, pickPhoto, writePng } from "./queries";
import type { Photo } from "./queries";
import * as design from "../../ui/Design";

export function AdjustPanel(props: { ed: Editor }) {
  const { ed } = props;
  const changed = () => !isIdentity(ed.adjust());
  return (
    <Section title={t("image_editor.adjustments")}>
      <View class="flex-col gap-3">
        <SliderRow name="Brightness" label={t("image_editor.brightness")} value={ed.brightness} min={-100} max={100} />
        <SliderRow name="Contrast" label={t("image_editor.contrast")} value={ed.contrast} min={-100} max={100} />
        <SliderRow name="Saturation" label={t("image_editor.saturation")} value={ed.saturation} min={-100} max={100} />
        <SliderRow name="Blur" label={t("image_editor.blur")} value={ed.blur} min={0} max={8} />
        <SwitchRow label={t("image_editor.grayscale")} name="Grayscale" checked={ed.grayscale} onChange={(on) => ed.grayscale.set(on)} />
        <SwitchRow label={t("image_editor.sepia")} name="Sepia" checked={ed.sepia} onChange={(on) => ed.sepia.set(on)} />
        <SwitchRow label={t("image_editor.invert")} name="Invert" checked={ed.invert} onChange={(on) => ed.invert.set(on)} />
        <Divider />
        <SwitchRow label={t("image_editor.show_before")} name="Show before" checked={ed.before} onChange={(on) => ed.before.set(on)} />
        <View testID="editor-adjust">
          <Muted>
            {ed.before()
              ? t("image_editor.showing_before", { summary: summary(ed.adjust()) })
              : t("image_editor.showing_after", { summary: summary(ed.adjust()) })}
          </Muted>
        </View>
        <View class="flex-row flex-wrap gap-2">
          <Button variant="primary" size="small" disabled={!changed()} onPress={() => ed.applyAdjust()}>
            {t("image_editor.apply_adjustments")}
          </Button>
          <Button variant="outline" size="small" disabled={!changed()} onPress={() => ed.setControls(IDENTITY)}>
            {t("image_editor.reset")}
          </Button>
        </View>
      </View>
    </Section>
  );
}

interface Row {
  number: number;
  label: string;
  at: boolean;
  index: number;
}

function HistoryRow(props: { ed: Editor; row: Accessor<Row> }) {
  const { ed, row } = props;
  return (
    <View
      role="button"
      hoverStyle={{ opacity: design.demo.press.hover }}
      activeStyle={{ opacity: design.demo.press.active }}
      focusVisibleStyle={focusRing()}
      accessibilityState={{ selected: row().at }}
      onPress={() => ed.travel(t("image_editor.showing"), (h: History<Bitmap>) => jump(h, row().index))}
      class="flex-row items-center gap-2 rounded-sm px-2 py-1"
      style={{ backgroundColor: row().at ? token("accent") : "transparent" }}
    >
      <Text class="text-sm text-muted-foreground">{row().number}</Text>
      <Text class="text-sm" style={{ color: row().at ? token("foreground") : token("muted-foreground") }}>
        {row().label}
      </Text>
    </View>
  );
}

export function HistoryPanel(props: { ed: Editor }) {
  const { ed } = props;
  const rows = computed<Row[]>(() => {
    const h = ed.history();
    return h.entries.map((e, i) => ({ number: numberOf(h, i), label: e.label, at: i === h.at, index: i }));
  });
  return (
    <Section title={t("image_editor.history")}>
      <View testID="editor-history" class="flex-col gap-1">
        <Each of={rows()} key={(r: Row) => r.number}>
          {(r) => <HistoryRow ed={ed} row={r} />}
        </Each>
        <Muted>{t("image_editor.steps_kept", { n: ed.history().entries.length, limit: LIMIT })}</Muted>
      </View>
    </Section>
  );
}

function reason(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return message === "not a PNG" ? "not a PNG or JPEG" : message;
}

function openPicked(ed: Editor, photo: Photo): void {
  let decoded: Bitmap;
  try {
    decoded = decodeImage(photo.bytes).fitWithin(OPEN_MAX);
  } catch (error) {
    ed.status.set(t("image_editor.status.not_opened", { name: photo.name, mime: photo.type, why: reason(error) }));
    return;
  }
  ed.resetAdjust();
  ed.crop.set(null);
  ed.commit(t("image_editor.step.open", { name: photo.name }), decoded);
  ed.status.set(t("image_editor.status.opened", { name: photo.name, w: decoded.width, h: decoded.height }));
}

export function FilePanel(props: { ed: Editor }) {
  const { ed } = props;
  let alive = true;
  cleanup(() => {
    alive = false;
  });
  const open = async () => {
    const photo = await pickPhoto(OPEN_MAX);
    if (!alive) return;
    if (photo === null) {
      ed.status.set(t("image_editor.status.open_cancelled"));
      return;
    }
    openPicked(ed, photo);
  };
  const exportPng = async () => {
    const img = ed.baked();
    let path: string | null;
    try {
      path = await chooseExportPath(t("image_editor.export_png"));
    } catch (error) {
      if (alive) ed.status.set(t("image_editor.status.no_save_dialog", { error: String(error) }));
      return;
    }
    if (!alive) return;
    if (path === null) {
      ed.status.set(t("image_editor.status.export_cancelled"));
      return;
    }
    const bytes = img.png();
    try {
      await writePng(path, bytes);
      ed.status.set(
        t("image_editor.status.saved", { w: img.width, h: img.height, kb: Math.ceil(bytes.length / 1024), path }),
      );
    } catch (error) {
      ed.status.set(t("image_editor.status.not_saved", { error: String(error) }));
    }
  };
  const copy = () => {
    const h = ed.history();
    const doc = current(h);
    const text = t("image_editor.copy_summary_text", {
      w: doc.width,
      h: doc.height,
      edits: numberOf(h, h.at),
      adjust: summary(ed.adjust()),
    });
    void copyText(text);
    ed.status.set(t("image_editor.status.copied", { summary: text }));
  };
  const reset = () => {
    ed.resetAdjust();
    ed.commit(t("image_editor.step.generated"), Bitmap.sample(SAMPLE.w, SAMPLE.h));
  };
  return (
    <Section title={t("image_editor.file")}>
      <View class="flex-col gap-2">
        <View class="flex-row flex-wrap gap-2">
          <Button variant="outline" size="small" onPress={() => void open()}>
            {t("image_editor.open_image")}
          </Button>
          <Button variant="outline" size="small" onPress={() => void exportPng()}>
            {t("image_editor.export_png")}
          </Button>
          <Button variant="outline" size="small" onPress={copy}>
            {t("image_editor.copy_summary")}
          </Button>
          <Button variant="outline" size="small" onPress={reset}>
            {t("image_editor.new_image")}
          </Button>
        </View>
        <Muted>{t("image_editor.file_note")}</Muted>
      </View>
    </Section>
  );
}
