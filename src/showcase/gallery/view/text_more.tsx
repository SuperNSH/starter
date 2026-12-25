import { signal, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../../ui/Button";
import { Section } from "../../../ui/Layout";
import { Body, Label, Muted } from "../../../ui/Text";
import { SwitchRow } from "../../../ui/Controls";
import { Field } from "../../../ui/Field";
import { NumberField } from "../../../ui/Number";

const FACTS = [
  { term: "gallery.text_more.platform", detail: "gallery.text_more.platform_value" },
  { term: "gallery.text_more.language", detail: "gallery.text_more.language_value" },
  { term: "gallery.text_more.license", detail: "gallery.text_more.license_value" },
] as const;

const PARAGRAPH = `The quick brown fox jumps over the lazy dog. Pack my box with five dozen liquor jugs. How vexingly quick daft zebras jump. Sphinx of black quartz, judge my vow. The five boxing wizards jump quickly. Crazy Fredrick bought many very exotic items.`;

const LINES = { min: 1, max: 6 };

export function TextMoreSection(): JSX.Element {
  const lines = signal(2);
  const expanded = signal(false);
  const stacked = signal(false);
  return (
    <Section title={t("gallery.text_more.title")}>
      <View class="flex-col gap-4">
        <SwitchRow label={t("gallery.text_more.stacked")} name="Stacked" checked={stacked} onChange={(next: boolean) => stacked.set(next)} />
        <View class="gap-2" testID="fact-list">
          {FACTS.map((fact, at) => (
            <View class={stacked() ? "flex-col gap-1 py-2" : "flex-row gap-4 py-2"}>
              <View style={stacked() ? {} : { width: 140, flexShrink: 0 }}>
                <Label>{t(fact.term)}</Label>
              </View>
              <View class="flex-1" testID={`fact-${at}`}>
                <Body>{t(fact.detail)}</Body>
              </View>
            </View>
          ))}
        </View>
        <Body>{t("gallery.text_more.markers")}</Body>
        <View class="gap-1" testID="clamped-text">
          <If when={expanded()} else={<Body numberOfLines={lines()}>{PARAGRAPH}</Body>}>
            <Body>{PARAGRAPH}</Body>
          </If>
          <Button
            variant="ghost"
            size="small"
            class="self-start"
            name={t(expanded() ? "gallery.text_more.show_less" : "gallery.text_more.show_more")}
            onPress={() => expanded.update((on) => !on)}
          >
            {t(expanded() ? "gallery.text_more.show_less" : "gallery.text_more.show_more")}
          </Button>
        </View>
        <If when={!expanded()}>
          <Field label={t("gallery.text_more.lines")}>
            <NumberField
              name="Lines"
              value={lines}
              onChange={(next: number | null) => lines.set(next ?? LINES.min)}
              placeholder={String(LINES.min)}
              min={LINES.min}
              max={LINES.max}
              testID="text-lines"
            />
          </Field>
          <Muted>{t("gallery.text_more.budget", { lines: lines() })}</Muted>
        </If>
      </View>
    </Section>
  );
}
