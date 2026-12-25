import { cleanup, Storage, signal, token, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { createForm, inputProps, numberInputProps } from "nsh-form";
import { NavPage } from "nsh/base";
import { PageScroll, PageBody } from "../../ui/Layout";
import { Columns, FieldGrid, Stack } from "../../ui/Columns";
import { Button } from "../../ui/Button";
import { ErrorLine } from "../../ui/Form";
import { TextField } from "../../ui/Field";
import { NumberField } from "../../ui/Number";
import { SliderControl } from "../../ui/Slider";
import { SwitchRow } from "../../ui/Controls";
import { SelectField, choice } from "../../ui/Select";
import { sleep } from "../../services/time";
import * as nav from "../../store/nav";
import { Muted, Title } from "../../ui/Text";
import { confirmDiscard, FieldRow, FieldSection, RadioChoices } from "./chrome";
import { shownError } from "./signup_form";
import { SERVER_LATENCY_MS } from "./rules";
import { hugOnDesktop } from "../../ui/Style";
import * as design from "../../ui/Design";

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
  let stored = DEFAULT_SETTINGS;
  const form = createForm(() => ({
    defaultValues: DEFAULT_SETTINGS,
    onSubmit: async ({ value }) => {
      saveError.set(null);
      savedOk.set(false);
      await sleep(SERVER_LATENCY_MS);
      try {
        await Storage.setItem(SETTINGS_KEY, JSON.stringify(toStored(value)));
        savedOk.set(true);
        stored = value;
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
      stored = fromStored(JSON.parse(json) as Partial<Stored>);
    } catch {
      stored = DEFAULT_SETTINGS;
    }
    form.reset(stored);
  });

  const back = () => {
    if (dirty()) confirmDiscard("forms.settings.discard_title", "forms.settings.discard_body", "forms.settings.discard", () => form.reset(stored));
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
          <Columns testID="settings-columns">
            <Stack testID="settings-column-start">
              <FieldSection title="forms.settings.account">
                <form.Field name="name" validators={{ onChange: ({ value }) => (value.trim() === "" ? t("forms.settings.name_required") : undefined) }}>
                  {(field) => (
                    <FieldRow label="forms.settings.name" error={shownError(field().state.meta.errors, attempts())}>
                      <TextField {...inputProps(field)} onChange={(text) => field().handleChange(text)} testID="settings-name" placeholder={t("forms.settings.name_placeholder")} />
                    </FieldRow>
                  )}
                </form.Field>
              </FieldSection>
              <FieldSection title="forms.settings.delivery">
                <form.Field name="notifications">
                  {(field) => (
                    <SwitchRow label={t("forms.settings.push")} testID="settings-push" checked={() => field().state.value as boolean} onChange={(on) => field().handleChange(on)} />
                  )}
                </form.Field>
                <form.Field name="weeklyDigest">
                  {(field) => (
                    <SwitchRow label={t("forms.settings.digest")} testID="settings-digest" checked={() => field().state.value as boolean} onChange={(on) => field().handleChange(on)} />
                  )}
                </form.Field>
              </FieldSection>
            </Stack>
            <Stack testID="settings-column-end">
              <FieldSection title="forms.settings.reading">
                <FieldGrid>
                  <form.Field name="startPage">
                    {(field) => (
                      <FieldRow label="forms.settings.start_page">
                        <SelectField
                          name={t("forms.settings.start_page")}
                          testID="settings-start-page"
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
                        <RadioChoices
                          name={t("forms.settings.editor_style")}
                          testID="settings-editor-style"
                          choices={EDITOR_STYLES}
                          value={() => field().state.value as string}
                          onPick={(style) => field().handleChange(style)}
                        />
                      </FieldRow>
                    )}
                  </form.Field>
                </FieldGrid>
                <form.Field name="fontScale">
                  {(field) => (
                    <FieldRow label="forms.settings.text_size">
                      <View class="w-full flex-row flex-wrap items-center gap-3">
                        <View class="flex-1" style={{ minWidth: design.layout.factMin, maxWidth: design.layout.fieldMax }}>
                          <SliderControl
                            name={t("forms.settings.text_size")}
                            value={() => field().state.value as number}
                            onChange={(next) => field().handleChange(next)}
                            min={0.8}
                            max={1.6}
                            step={0.1}
                            testID="settings-text-size"
                          />
                        </View>
                        <Muted>{`${(field().state.value as number).toFixed(1)}×`}</Muted>
                        <View>
                          <NumberField
                            ref={numberInputProps(field).ref}
                            onFocus={numberInputProps(field).onFocus}
                            onBlur={numberInputProps(field).onBlur}
                            name={t("forms.settings.text_size")}
                            value={() => field().state.value as number | null}
                            onChange={(next) => field().handleChange(next as number)}
                            placeholder={t("forms.settings.text_size")}
                            min={0.8}
                            max={1.6}
                            step={0.1}
                            testID="settings-font-scale"
                          />
                        </View>
                      </View>
                    </FieldRow>
                  )}
                </form.Field>
              </FieldSection>
            </Stack>
          </Columns>
          <Button testID="settings-save" class={hugOnDesktop()} onPress={() => void form.handleSubmit()}>
            {submitting() ? t("forms.settings.saving") : savedOk() && !dirty() ? t("forms.settings.saved") : t("forms.settings.save")}
          </Button>
          {saveError() === null ? null : <ErrorLine error={saveError()} testID="settings-error" />}
        </PageBody>
      </PageScroll>
    </NavPage>
  );
}
