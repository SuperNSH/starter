import { signal, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button, ChoiceButton } from "../../../ui/Button";
import { DropdownMenu, MenuEntry } from "../../../ui/Popups";
import { Section } from "../../../ui/Layout";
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
const ALIGNS = ["gallery.button_groups.left", "gallery.button_groups.center", "gallery.button_groups.right"] as const;
const MARKS = ["gallery.button_groups.bold", "gallery.button_groups.italic", "gallery.button_groups.underline"] as const;

function Hairline(props: { vertical: boolean }): JSX.Element {
  return <View class={props.vertical ? "h-px w-full bg-border" : "w-px self-stretch bg-border"} />;
}

function Joined(props: { vertical: boolean; items: JSX.Element[] }): JSX.Element {
  return (
    <View
      class={`${props.vertical ? "flex-col" : "flex-row"} self-start overflow-hidden rounded-(--radius) border border-border bg-card`}
    >
      {props.items.flatMap((item, at) => (at > 0 ? [<Hairline vertical={props.vertical} />, item] : [item]))}
    </View>
  );
}

export function ButtonGroupsSection(): JSX.Element {
  const last = signal<Did>("gallery.button_groups.did_nothing");
  const did = (what: Did) => () => last.set(what);
  const align = signal(0);
  const marks = signal([true, false, false]);
  const toggleMark = (at: number) => () => marks.update((list) => list.map((on, index) => (index === at ? !on : on)));
  const segment = (label: string, selected: boolean, onPress: () => void) => (
    <ChoiceButton name={label} selected={selected} onPress={onPress}>
      {label}
    </ChoiceButton>
  );
  return (
    <Section title={t("gallery.button_groups.title")}>
      <View class="flex-col gap-4">
        <Label>{t("gallery.button_groups.split")}</Label>
        <View class="flex-row flex-wrap gap-3">
          <View class="flex-row self-start overflow-hidden rounded-(--radius)">
            <Button variant="primary" onPress={did("gallery.button_groups.did_save")}>
              {t("gallery.button_groups.save")}
            </Button>
            <DropdownMenu triggerLabel="More save options">
              <MenuEntry onSelect={did("gallery.button_groups.did_save_as_file")}>
                {t("gallery.button_groups.save_as_file")}
              </MenuEntry>
              <MenuEntry onSelect={did("gallery.button_groups.did_save_as_template")}>
                {t("gallery.button_groups.save_as_template")}
              </MenuEntry>
            </DropdownMenu>
          </View>
          <DropdownMenu triggerLabel={t("gallery.button_groups.export")}>
            <MenuEntry onSelect={did("gallery.button_groups.did_export_csv")}>
              {t("gallery.button_groups.export_csv")}
            </MenuEntry>
            <MenuEntry onSelect={did("gallery.button_groups.did_export_pdf")}>
              {t("gallery.button_groups.export_pdf")}
            </MenuEntry>
          </DropdownMenu>
        </View>
        <Muted>{t("gallery.button_groups.last", { action: t(last()) })}</Muted>
        <Label>{t("gallery.button_groups.groups")}</Label>
        <View class="flex-row flex-wrap items-start gap-4">
          <Joined
            vertical={false}
            items={[
              segment(t("gallery.button_groups.day"), false, did("gallery.button_groups.did_day")),
              segment(t("gallery.button_groups.week"), false, did("gallery.button_groups.did_week")),
              segment(t("gallery.button_groups.month"), false, did("gallery.button_groups.did_month")),
            ]}
          />
          <Joined
            vertical
            items={[
              segment(t("gallery.button_groups.top"), false, did("gallery.button_groups.did_top")),
              segment(t("gallery.button_groups.middle"), false, did("gallery.button_groups.did_middle")),
              segment(t("gallery.button_groups.bottom"), false, did("gallery.button_groups.did_bottom")),
            ]}
          />
        </View>
        <Label>{t("gallery.button_groups.selection")}</Label>
        <View class="flex-row flex-wrap gap-4">
          <Joined
            vertical={false}
            items={ALIGNS.map((key, at) => segment(t(key), align() === at, () => align.set(at)))}
          />
          <View testID="marks-segments">
            <Joined
              vertical={false}
              items={MARKS.map((key, at) => segment(t(key), marks()[at], toggleMark(at)))}
            />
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
