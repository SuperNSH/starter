import { signal, View } from "nsh";
import type { JSX, Signal } from "nsh";
import { t } from "nsh/i18n";
import type { TranslationKey } from "nsh/i18n";
import { ButtonGroup } from "../../../ui/ButtonGroup";
import { DropdownMenu, MenuEntry } from "../../../ui/Popups";
import { Section } from "../../../ui/Layout";
import { SplitButton } from "../../../ui/SplitButton";
import { Label, Muted } from "../../../ui/Text";

type Did =
  | "gallery.button_groups.did_nothing"
  | "gallery.button_groups.did_save"
  | "gallery.button_groups.did_save_as_file"
  | "gallery.button_groups.did_save_as_template"
  | "gallery.button_groups.did_export_csv"
  | "gallery.button_groups.did_export_pdf"
  | "gallery.button_groups.did_day"
  | "gallery.button_groups.did_week"
  | "gallery.button_groups.did_month"
  | "gallery.button_groups.did_top"
  | "gallery.button_groups.did_middle"
  | "gallery.button_groups.did_bottom";

const ALIGNED = [
  "gallery.button_groups.aligned_left",
  "gallery.button_groups.aligned_center",
  "gallery.button_groups.aligned_right",
] as const;
const RANGES = [
  { label: "gallery.button_groups.day", did: "gallery.button_groups.did_day" },
  { label: "gallery.button_groups.week", did: "gallery.button_groups.did_week" },
  { label: "gallery.button_groups.month", did: "gallery.button_groups.did_month" },
] as const;
const EDGES = [
  { label: "gallery.button_groups.top", did: "gallery.button_groups.did_top" },
  { label: "gallery.button_groups.middle", did: "gallery.button_groups.did_middle" },
  { label: "gallery.button_groups.bottom", did: "gallery.button_groups.did_bottom" },
] as const;
const ALIGNS = ["gallery.button_groups.left", "gallery.button_groups.center", "gallery.button_groups.right"] as const;
const MARKS = ["gallery.button_groups.bold", "gallery.button_groups.italic", "gallery.button_groups.underline"] as const;

export function ButtonGroupsSection(): JSX.Element {
  const last = signal<Did>("gallery.button_groups.did_nothing");
  const did = (what: Did) => () => last.set(what);
  const range = signal(1);
  const edge = signal(0);
  const align = signal(0);
  const marks = signal([true, false, false]);
  const toggleMark = (at: number) => () => marks.update((list) => list.map((on, index) => (index === at ? !on : on)));
  const choices = (list: readonly { label: TranslationKey; did: Did }[], chosen: Signal<number>) =>
    list.map((choice, at) => ({
      label: t(choice.label),
      selected: chosen() === at,
      onPress: () => {
        chosen.set(at);
        last.set(choice.did);
      },
    }));
  return (
    <Section title={t("gallery.button_groups.title")}>
      <View class="flex-col gap-4">
        <View class="gap-2">
          <Label>{t("gallery.button_groups.split")}</Label>
          <View class="flex-row flex-wrap gap-3">
            <SplitButton
              label={t("gallery.button_groups.save")}
              menuLabel={t("gallery.button_groups.save_options")}
              onPress={did("gallery.button_groups.did_save")}
            >
              <MenuEntry onSelect={did("gallery.button_groups.did_save_as_file")}>
                {t("gallery.button_groups.save_as_file")}
              </MenuEntry>
              <MenuEntry onSelect={did("gallery.button_groups.did_save_as_template")}>
                {t("gallery.button_groups.save_as_template")}
              </MenuEntry>
            </SplitButton>
            <DropdownMenu triggerLabel={t("gallery.button_groups.export")}>
              <MenuEntry onSelect={did("gallery.button_groups.did_export_csv")}>
                {t("gallery.button_groups.export_csv")}
              </MenuEntry>
              <MenuEntry onSelect={did("gallery.button_groups.did_export_pdf")}>
                {t("gallery.button_groups.export_pdf")}
              </MenuEntry>
            </DropdownMenu>
          </View>
        </View>
        <Muted>{t("gallery.button_groups.last", { action: t(last()) })}</Muted>
        <View class="gap-2">
          <Label>{t("gallery.button_groups.groups")}</Label>
          <View class="flex-row flex-wrap items-start gap-4">
            <ButtonGroup items={choices(RANGES, range)} />
            <ButtonGroup vertical items={choices(EDGES, edge)} />
          </View>
        </View>
        <View class="gap-2">
          <Label>{t("gallery.button_groups.selection")}</Label>
          <View class="flex-row flex-wrap gap-4">
            <ButtonGroup
              items={ALIGNS.map((key, at) => ({ label: t(key), selected: align() === at, onPress: () => align.set(at) }))}
            />
            <View testID="marks-segments">
              <ButtonGroup
                items={MARKS.map((key, at) => ({ label: t(key), selected: marks()[at], onPress: toggleMark(at) }))}
              />
            </View>
          </View>
        </View>
        <Muted>
          {t("gallery.button_groups.status", {
            align: t(ALIGNED[align()]),
            marks: MARKS.filter((_, at) => marks()[at]).map((key) => t(key)).join(", ") || t("gallery.button_groups.none"),
          })}
        </Muted>
      </View>
    </Section>
  );
}
