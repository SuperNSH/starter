import { signal, token, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Field, MultilineField, NumericField as TextNumericField, PasswordField, TextField } from "../../../ui/Field";
import { CheckboxRow, CheckboxTriState, ProgressControl, ProgressIndeterminate, RadioGroupControl, SwitchRow } from "../../../ui/Controls";
import { SliderControl } from "../../../ui/Slider";
import { TabBar, ToggleBar, ToggleControl } from "../../../ui/Tabs";
import { AvatarGroupOf, AvatarImage } from "../../../ui/Avatar";
import { FieldGrid } from "../../../ui/Columns";
import { Badge, Section } from "../../../ui/Layout";
import { Chevron, ListRow, NavRow } from "../../../ui/Nav";
import { CalendarOf, DatePickerOf, TimeFieldOf } from "../../../ui/Pickers";
import { NumberField, OtpField } from "../../../ui/Number";
import { ColorPickerOf } from "../../../ui/Color";
import { SwatchButton } from "../../../ui/Swatches";
import { todayIso } from "../../../ui/DateTime/dates";
import { Muted } from "../../../ui/Text";
import * as design from "../../../ui/Design";

const TABS = ["gallery.selection.overview", "gallery.selection.activity", "gallery.selection.logs"] as const;
const CHANNELS = ["gallery.controls.by_email", "gallery.controls.by_push"] as const;
const ACCENTS = ["primary", "chart-2", "chart-3", "chart-4", "chart-5"] as const;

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
        <FieldGrid>
          <Field label={t("gallery.fields.display_name")}>
            <TextField value={name()} onChange={(next: string) => name.set(next)} placeholder="Ada Lovelace" />
          </Field>
          <Field label={t("gallery.fields.password")}>
            <PasswordField value={password()} onChange={(next: string) => password.set(next)} placeholder="••••••••" />
          </Field>
          <Field label={t("gallery.fields.amount")}>
            <TextNumericField value={amount()} onChange={(next: string) => amount.set(next)} placeholder="0" />
          </Field>
        </FieldGrid>
        <Field label={t("gallery.fields.about_you")}>
          <MultilineField
            testID="gallery-multiline"
            value={bio()}
            onChange={(next: string) => bio.set(next)}
            placeholder={t("gallery.fields.about_you_hint")}
          />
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
  const channels = signal<number>(CHANNELS.length);
  const alone = signal(0);
  const holds = (at: number) => channels() === CHANNELS.length || (channels() === 1 && alone() === at);
  const tick = (at: number, next: boolean) => {
    alone.set(next ? at : 1 - at);
    channels.update((count) => count + (next ? 1 : -1));
  };
  const plans = [t("gallery.controls.basic"), t("gallery.controls.standard"), t("gallery.controls.pro")];
  const plan = signal(plans[1]);
  const level = signal(60);
  return (
    <Section title={t("gallery.controls.title")}>
      <View class="flex-col gap-4">
        <View class="flex-row flex-wrap items-start gap-8" testID="gallery-choices">
          <View class="flex-col gap-3">
            <SwitchRow label="Wi-Fi" name="Wi-Fi" checked={wifi} onChange={(next: boolean) => wifi.set(next)} />
            <Muted>{t(wifi() ? "gallery.controls.wifi_on" : "gallery.controls.wifi_off")}</Muted>
            <CheckboxRow
              label={t("gallery.controls.subscribe")}
              checked={subscribe}
              onChange={(next: boolean) => subscribe.set(next)}
            />
          </View>
          <View class="flex-col">
            <CheckboxTriState label={t("gallery.controls.select_all")} selected={channels} total={CHANNELS.length} />
            <View class="flex-col pl-8">
              {CHANNELS.map((key, at) => (
                <CheckboxRow label={t(key)} checked={() => holds(at)} onChange={(next: boolean) => tick(at, next)} />
              ))}
            </View>
          </View>
          <RadioGroupControl options={plans} value={plan} testID="gallery-plan" />
        </View>
        <SliderControl value={level} min={0} max={100} />
        <ProgressControl value={level()} />
        <ProgressIndeterminate />
        <Muted>{t("gallery.controls.level", { level: Math.round(level()) })}</Muted>
        <Muted>{t("gallery.controls.selected", { count: channels(), plan: plan() })}</Muted>
      </View>
    </Section>
  );
}

export function SelectionSection(): JSX.Element {
  const tab = signal(0);
  const bold = signal(true);
  const italic = signal(false);
  return (
    <Section title={t("gallery.selection.title")}>
      <View class="flex-col gap-4">
        <View class="flex-row flex-wrap items-center gap-3">
          <View testID="selection-tabs">
            <TabBar selected={tab} labels={TABS.map((key) => t(key))} onSelect={(at: number) => tab.set(at)} />
          </View>
          <Muted>{t("gallery.selection.showing", { tab: t(TABS[tab()]) })}</Muted>
        </View>
        <View class="flex-row flex-wrap items-center gap-6">
        <ToggleBar>
          <ToggleControl pressed={bold} onChange={(next: boolean) => bold.set(next)}>
            {t("gallery.selection.bold")}
          </ToggleControl>
          <ToggleControl pressed={italic} onChange={(next: boolean) => italic.set(next)}>
            {t("gallery.selection.italic")}
          </ToggleControl>
        </ToggleBar>
        <View class="flex-row items-center gap-3">
          <AvatarImage src={null} name="Ada Lovelace" size={design.height.avatar} />
          <AvatarGroupOf limit={2} size={design.height.strip}>
            <AvatarImage src={null} name="Grace Hopper" size={design.height.strip} />
            <AvatarImage src={null} name="Alan Turing" size={design.height.strip} />
            <AvatarImage src={null} name="Edsger Dijkstra" size={design.height.strip} />
          </AvatarGroupOf>
        </View>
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
          onPress={() => which.set("Archive")}
        />
        <Muted>{t("gallery.nav_rows.selected", { row: t(rowName(which())) })}</Muted>
        <ListRow
          first
          title={t("gallery.nav_rows.report")}
          detail={t("gallery.nav_rows.report_detail")}
          testID="nav-record"
          selected={selected("Record")}
          onPress={() => which.set("Record")}
        />
      </View>
    </Section>
  );
}

export function PickersSection(): JSX.Element {
  const chosen = signal<string | null>(todayIso());
  const time = signal("09:30");
  const count = signal<number | null>(3);
  const code = signal("");
  const swatch = signal(0);
  const custom = signal<string | null>(null);
  const accent = () => custom() ?? token(ACCENTS[swatch()]);
  return (
    <Section title={t("gallery.pickers.title")}>
      <View class="flex-col gap-4">
        <View class="flex-row flex-wrap items-start gap-6">
          <CalendarOf value={chosen} onChange={(next: string | null) => chosen.set(next)} />
          <View class="flex-1 min-w-[240px] flex-col items-start gap-4" testID="gallery-picker-fields">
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
          </View>
        </View>
        <View class="w-full" testID="gallery-color" style={{ maxWidth: design.layout.fieldMax }}>
          <ColorPickerOf value={accent} onChange={(color) => custom.set(color)} />
        </View>
        <View class="flex-row gap-2">
          {ACCENTS.map((name, at) => (
            <SwatchButton
              color={token(name)}
              name={t("gallery.pickers.swatch", { n: at + 1 })}
              selected={custom() === null && swatch() === at}
              onPress={() => {
                custom.set(null);
                swatch.set(at);
              }}
            />
          ))}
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
