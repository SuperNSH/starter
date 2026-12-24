import { signal, token, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button, IconSvgButton } from "../../../ui/Button";
import { REDO, UNDO } from "../../../ui/Icons";
import { Field, MultilineField, NumericField as TextNumericField, PasswordField, TextField } from "../../../ui/Field";
import { CheckboxRow, CheckboxTriState, ProgressControl, ProgressIndeterminate, RadioGroupControl, SwitchRow } from "../../../ui/Controls";
import { SliderControl } from "../../../ui/Slider";
import { TabBar, ToggleBar, ToggleControl, ToolbarBar, ToolbarDivider } from "../../../ui/Tabs";
import { AvatarGroupOf, AvatarImage } from "../../../ui/Avatar";
import { Badge, Section } from "../../../ui/Layout";
import { Chevron, ListRow, NavRow } from "../../../ui/Nav";
import { CalendarOf, DatePickerOf, TimeFieldOf } from "../../../ui/Pickers";
import { NumberField, OtpField } from "../../../ui/Number";
import { ColorPickerOf, ColorSwatchOf } from "../../../ui/Color";
import { Muted } from "../../../ui/Text";
import * as design from "../../../ui/Design";

const TABS = ["gallery.selection.overview", "gallery.selection.activity", "gallery.selection.logs"] as const;

function rowName(row: string): "gallery.nav_rows.home" | "gallery.nav_rows.inbox" | "gallery.nav_rows.reports" | "gallery.nav_rows.archive" | "gallery.nav_rows.record" {
  switch (row) {
    case "Home":
      return "gallery.nav_rows.home";
    case "Inbox":
      return "gallery.nav_rows.inbox";
    case "Reports":
      return "gallery.nav_rows.reports";
    case "Archive":
      return "gallery.nav_rows.archive";
    default:
      return "gallery.nav_rows.record";
  }
}

export function FieldsSection(): JSX.Element {
  const name = signal("");
  const password = signal("");
  const bio = signal("");
  const amount = signal("");
  return (
    <Section title={t("gallery.fields.title")}>
      <View class="flex-col gap-4">
        <Field label={t("gallery.fields.display_name")}>
          <TextField value={name()} onChange={(next: string) => name.set(next)} placeholder="Ada Lovelace" />
        </Field>
        <Field label={t("gallery.fields.password")}>
          <PasswordField value={password()} onChange={(next: string) => password.set(next)} placeholder="••••••••" />
        </Field>
        <Field label={t("gallery.fields.about_you")}>
          <MultilineField
            testID="gallery-multiline"
            value={bio()}
            onChange={(next: string) => bio.set(next)}
            placeholder={t("gallery.fields.about_you_hint")}
          />
        </Field>
        <Field label={t("gallery.fields.amount")}>
          <TextNumericField value={amount()} onChange={(next: string) => amount.set(next)} placeholder="0" />
        </Field>
        <If when={`${name()}${password()}${bio()}${amount()}` !== ""}>
          <Muted>{`${name()} ${password() === "" ? "" : "•••"} ${bio()} ${amount()}`}</Muted>
        </If>
      </View>
    </Section>
  );
}

export function ControlsSection(): JSX.Element {
  const wifi = signal(true);
  const subscribe = signal(false);
  const all = signal(2);
  const plans = [t("gallery.controls.basic"), t("gallery.controls.standard"), t("gallery.controls.pro")];
  const plan = signal(plans[1]);
  const level = signal(60);
  return (
    <Section title={t("gallery.controls.title")}>
      <View class="flex-col gap-4">
        <SwitchRow label="Wi-Fi" name="Wi-Fi" checked={wifi} onChange={(next: boolean) => wifi.set(next)} />
        <Muted>{t(wifi() ? "gallery.controls.wifi_on" : "gallery.controls.wifi_off")}</Muted>
        <CheckboxRow
          label={t("gallery.controls.subscribe")}
          checked={subscribe}
          onChange={(next: boolean) => subscribe.set(next)}
        />
        <CheckboxTriState label={t("gallery.controls.select_all")} selected={all} total={2} />
        <RadioGroupControl options={plans} value={plan} testID="gallery-plan" />
        <SliderControl value={level} min={0} max={100} />
        <ProgressControl value={level()} />
        <ProgressIndeterminate />
        <Muted>{t("gallery.controls.level", { level: Math.round(level()) })}</Muted>
        <Muted>{t("gallery.controls.selected", { count: all(), plan: plan() })}</Muted>
      </View>
    </Section>
  );
}

export function SelectionSection(): JSX.Element {
  const tab = signal(0);
  const bold = signal(true);
  const italic = signal(false);
  const noop = () => {};
  return (
    <Section title={t("gallery.selection.title")}>
      <View class="flex-col gap-4">
        <View testID="selection-tabs">
          <TabBar selected={tab} labels={TABS.map((key) => t(key))} onSelect={(at: number) => tab.set(at)} />
        </View>
        <Muted>{t("gallery.selection.showing", { tab: t(TABS[tab()]) })}</Muted>
        <ToggleBar>
          <ToggleControl pressed={bold} onChange={(next: boolean) => bold.set(next)}>
            {t("gallery.selection.bold")}
          </ToggleControl>
          <ToggleControl pressed={italic} onChange={(next: boolean) => italic.set(next)}>
            {t("gallery.selection.italic")}
          </ToggleControl>
        </ToggleBar>
        <ToolbarBar>
          <IconSvgButton svg={UNDO} name="Undo" onPress={noop} />
          <IconSvgButton svg={REDO} name="Redo" onPress={noop} />
          <ToolbarDivider />
          <Button variant="ghost" size="small" onPress={noop}>
            {t("gallery.selection.share")}
          </Button>
        </ToolbarBar>
        <View class="flex-row items-center gap-3">
          <AvatarImage src={null} name="Ada Lovelace" size={design.showcase.avatar.large} />
          <AvatarGroupOf limit={2} size={design.showcase.avatar.small}>
            <AvatarImage src={null} name="Grace Hopper" size={design.showcase.avatar.small} />
            <AvatarImage src={null} name="Alan Turing" size={design.showcase.avatar.small} />
            <AvatarImage src={null} name="Edsger Dijkstra" size={design.showcase.avatar.small} />
          </AvatarGroupOf>
        </View>
      </View>
    </Section>
  );
}

export function NavRowsSection(): JSX.Element {
  const which = signal<string>("Home");
  const selected = (row: string) => which() === row;
  return (
    <Section title={t("gallery.nav_rows.title")}>
      <View class="flex-col gap-2">
        <NavRow label={t(rowName("Home"))} selected={selected("Home")} testID="nav-home" onPress={() => which.set("Home")} />
        <NavRow
          label={t(rowName("Inbox"))}
          selected={selected("Inbox")}
          testID="nav-inbox"
          trailing={<Badge tone="primary">4</Badge>}
          onPress={() => which.set("Inbox")}
        />
        <NavRow
          label={t(rowName("Reports"))}
          selected={selected("Reports")}
          testID="nav-reports"
          trailing={<Chevron />}
          onPress={() => which.set("Reports")}
        />
        <NavRow
          label={t(rowName("Archive"))}
          selected={selected("Archive")}
          testID="nav-archive"
          trailing={<Chevron />}
          disabled
          onPress={() => {}}
        />
        <Muted>{t("gallery.nav_rows.selected", { row: t(rowName(which())) })}</Muted>
        <ListRow
          title={t("gallery.nav_rows.report")}
          detail={t("gallery.nav_rows.report_detail")}
          testID="nav-record"
          onPress={() => which.set("Record")}
        />
      </View>
    </Section>
  );
}

export function PickersSection(): JSX.Element {
  const chosen = signal<string | null>(null);
  const time = signal("--:--");
  const count = signal<number | null>(3);
  const code = signal("");
  const accent = signal(token("primary"));
  return (
    <Section title={t("gallery.pickers.title")}>
      <View class="flex-col gap-4">
        <CalendarOf value={chosen} onChange={(next: string | null) => chosen.set(next)} />
        <DatePickerOf
          name="Start date"
          value={chosen}
          placeholder={t("gallery.pickers.pick_date")}
          onChange={(next: string | null) => chosen.set(next)}
        />
        <Field label={t("gallery.pickers.start_time")}>
          <TimeFieldOf name="Start time" value={time} onChange={(next: string) => time.set(next)} />
        </Field>
        <Field label={t("gallery.pickers.seats")}>
          <NumberField
            name="Seats"
            value={count}
            placeholder="1"
            onChange={(next: number | null) => count.set(next)}
          />
        </Field>
        <Field label={t("gallery.pickers.code")}>
          <OtpField name="Code" value={code} length={6} groups={2} onChange={(next: string) => code.set(next)} />
        </Field>
        <ColorPickerOf value={accent} />
        <View class="flex-row gap-2">
          <ColorSwatchOf color={token("primary")} selected />
        </View>
        <Muted>
          {t("gallery.pickers.status", {
            date: chosen() ?? t("gallery.pickers.none"),
            time: time(),
            code: code() || t("gallery.pickers.none"),
          })}
        </Muted>
      </View>
    </Section>
  );
}
