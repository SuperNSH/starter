import { NumberInput, Slider } from "nsh/base";
import { cleanup, Storage, signal, Text, token } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { createForm, inputProps, numberInputProps, sliderProps } from "nsh-form";
import { NavPage } from "nsh/base";
import { PageScroll, PageBody } from "../../ui/Layout";
import { Button } from "../../ui/Button";
import { ErrorLine } from "../../ui/Form";
import { TextField, fieldHeight } from "../../ui/Field";
import { SwitchRow, RadioRow } from "../../ui/Controls";
import { SelectField, choice } from "../../ui/Select";
import { sleep } from "../../services/time";
import * as nav from "../../store/nav";
import { Title } from "../../ui/Text";
import { confirmDiscard, FieldRow, FieldSection } from "./chrome";
import { shownError } from "./signup_form";
import { SERVER_LATENCY_MS } from "./rules";
import { hugOnDesktop } from "../../ui/Style";
import { numberInputStyle } from "../../ui/Number";

export const SETTINGS_KEY = "forms.settings";

export interface Settings {
  name: string;
  startPage: string;
  editorStyle: string;
  notifications: boolean;
  weeklyDigest: boolean;
  fontScale: number;
}

export const DEFAULT_SETTINGS: Settings = {
  name: "",
  startPage: "feed",
  editorStyle: "markdown",
  notifications: true,
  weeklyDigest: false,
  fontScale: 1,
};

interface Stored {
  display_name: string;
  start_page: string;
  editor_style: string;
  notifications: boolean;
  weekly_digest: boolean;
  font_scale: number;
}

function toStored(value: Settings): Stored {
  return {
    display_name: value.name,
    start_page: value.startPage,
    editor_style: value.editorStyle,
    notifications: value.notifications,
    weekly_digest: value.weeklyDigest,
    font_scale: value.fontScale,
  };
}

function fromStored(raw: Partial<Stored>): Settings {
  return {
    name: raw.display_name ?? DEFAULT_SETTINGS.name,
    startPage: raw.start_page ?? DEFAULT_SETTINGS.startPage,
    editorStyle: raw.editor_style ?? DEFAULT_SETTINGS.editorStyle,
    notifications: raw.notifications ?? DEFAULT_SETTINGS.notifications,
    weeklyDigest: raw.weekly_digest ?? DEFAULT_SETTINGS.weeklyDigest,
    fontScale: raw.font_scale ?? DEFAULT_SETTINGS.fontScale,
  };
}

const START_PAGES = [
  { value: "feed", title: "forms.settings.page.feed" },
  { value: "profile", title: "forms.settings.page.profile" },
  { value: "bookmarks", title: "forms.settings.page.bookmarks" },
] as const;

const EDITOR_STYLES = [
  { value: "markdown", title: "forms.settings.markdown" },
  { value: "plain", title: "forms.settings.plain" },
] as const;

export interface SettingsPageProps {
  onBack: () => void;
}

export function SettingsPage(props: SettingsPageProps): JSX.Element {
  const saveError = signal<string | null>(null);
  const savedOk = signal(false);
  const form = createForm(() => ({
    defaultValues: DEFAULT_SETTINGS,
    onSubmit: async ({ value }) => {
      saveError.set(null);
      savedOk.set(false);
      await sleep(SERVER_LATENCY_MS);
      try {
        await Storage.setItem(SETTINGS_KEY, JSON.stringify(toStored(value)));
        savedOk.set(true);
        form.reset(value);
      } catch (error) {
        const full = /full|quota/i.test(String(error));
        saveError.set(t(full ? "forms.settings.storage_full" : "forms.settings.write_failed"));
      }
    },
  }));
  const attempts = form.useStore((s) => s.submissionAttempts);
  const dirty = form.useStore((s) => s.isDirty);
  const submitting = form.useStore((s) => s.isSubmitting);

  void Storage.getItem(SETTINGS_KEY).then((json) => {
    if (json === null) return;
    try {
      form.reset(fromStored(JSON.parse(json) as Partial<Stored>));
    } catch {
      form.reset(DEFAULT_SETTINGS);
    }
  });

  const back = () => {
    if (dirty()) confirmDiscard("forms.settings.discard_title", "forms.settings.discard_body", "forms.settings.discard", () => form.reset(DEFAULT_SETTINGS));
    else props.onBack();
  };
  cleanup(
    nav.guardLeaving(() => {
      back();
      return false;
    }),
  );

  return (
    <NavPage headerVisible={false} popOnBack={false} testID="forms-settings" style={{ backgroundColor: token("background") }} onBackPress={back}>
      <PageScroll testID="forms-settings-scroll" top={0}>
        <PageBody>
          <Title>{t("forms.settings.title")}</Title>
          <FieldSection title="forms.settings.account">
            <form.Field name="name" validators={{ onChange: ({ value }) => (value.trim() === "" ? t("forms.settings.name_required") : undefined) }}>
              {(field) => (
                <FieldRow label="forms.settings.name" error={shownError(field().state.meta.errors, attempts())}>
                  <TextField {...inputProps(field)} onChange={(text) => field().handleChange(text)} testID="settings-name" placeholder={t("forms.settings.name_placeholder")} />
                </FieldRow>
              )}
            </form.Field>
          </FieldSection>
          <FieldSection title="forms.settings.reading">
            <form.Field name="startPage">
              {(field) => (
                <FieldRow label="forms.settings.start_page">
                  <SelectField
                    name="settings-start-page"
                    placeholder={t("forms.settings.pick_page")}
                    items={START_PAGES.map((p) => choice(p.value, t(p.title)))}
                    value={() => field().state.value as string}
                    onChange={(next) => field().handleChange(next ?? "feed")}
                  />
                </FieldRow>
              )}
            </form.Field>
            <form.Field name="editorStyle">
              {(field) => (
                <FieldRow label="forms.settings.editor_style">
                  {EDITOR_STYLES.map((s) => (
                    <RadioRow
                      label={t(s.title)}
                      testID={`settings-style-${s.value}`}
                      checked={() => field().state.value === s.value}
                      onChange={(on) => on && field().handleChange(s.value)}
                    />
                  ))}
                </FieldRow>
              )}
            </form.Field>
            <form.Field name="fontScale">
              {(field) => (
                <FieldRow label="forms.settings.text_size">
                  <Slider {...sliderProps(field)} min={0.8} max={1.6} step={0.1} testID="settings-text-size" />
                  <Text>{`${(field().state.value as number).toFixed(1)}×`}</Text>
                  <NumberInput {...numberInputProps(field)} testID="settings-font-scale" inputStyle={numberInputStyle(fieldHeight())} />
                </FieldRow>
              )}
            </form.Field>
          </FieldSection>
          <FieldSection title="forms.settings.delivery">
            <form.Field name="notifications">
              {(field) => (
                <SwitchRow label={t("forms.settings.push")} name="settings-push" checked={() => field().state.value as boolean} onChange={(on) => field().handleChange(on)} />
              )}
            </form.Field>
            <form.Field name="weeklyDigest">
              {(field) => (
                <SwitchRow label={t("forms.settings.digest")} name="settings-digest" checked={() => field().state.value as boolean} onChange={(on) => field().handleChange(on)} />
              )}
            </form.Field>
          </FieldSection>
          <Button testID="settings-save" class={hugOnDesktop()} onPress={() => void form.handleSubmit()}>
            {submitting() ? t("forms.settings.saving") : savedOk() && !dirty() ? t("forms.settings.saved") : t("forms.settings.save")}
          </Button>
          {saveError() === null ? null : <ErrorLine error={saveError()} testID="settings-error" />}
        </PageBody>
      </PageScroll>
    </NavPage>
  );
}
