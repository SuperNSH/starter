import { ColorPicker, NumberInput, Slider, TimeField } from "nsh/base";
import { token, View } from "nsh";
import type { JSX } from "nsh";
import { t, type TranslationKey } from "nsh/i18n";
import { ComboboxField, SelectField, choice } from "../../ui/Select";
import { BirthDatePicker } from "./birth_date";
import { Muted } from "../../ui/Text";
import { RadioRow, SwitchRow } from "../../ui/Controls";
import { ColorSwatchOf } from "../../ui/Color";
import { Button } from "../../ui/Button";
import { Hint, FieldRow, FieldSection } from "./chrome";
import { shownError, type SignUpContext } from "./signup_form";
import { budgetError } from "./rules";
import { numberInputProps, sliderProps, colorPickerProps, timeFieldProps } from "nsh-form";
import { fieldHeight, fieldSurface } from "../../ui/Field";
import { numberInputStyle } from "../../ui/Number";
import * as design from "../../ui/Design";

const REGIONS: { value: string; title: TranslationKey }[] = [
  { value: "eu", title: "forms.sign_up.region.eu" },
  { value: "na", title: "forms.sign_up.region.na" },
  { value: "apac", title: "forms.sign_up.region.apac" },
  { value: "sa", title: "forms.sign_up.region.sa" },
  { value: "amea", title: "forms.sign_up.region.amea" },
];
const INTERESTS: { value: string; title: TranslationKey }[] = [
  { value: "cycling", title: "forms.sign_up.interest.cycling" },
  { value: "photography", title: "forms.sign_up.interest.photography" },
  { value: "cooking", title: "forms.sign_up.interest.cooking" },
  { value: "climbing", title: "forms.sign_up.interest.climbing" },
  { value: "board_games", title: "forms.sign_up.interest.board_games" },
  { value: "astronomy", title: "forms.sign_up.interest.astronomy" },
];
const PLANS: { value: string; title: TranslationKey }[] = [
  { value: "free", title: "forms.sign_up.plan.free" },
  { value: "pro", title: "forms.sign_up.plan.pro" },
  { value: "team", title: "forms.sign_up.plan.team" },
];
const SWATCHES = ["chart-1", "chart-2", "chart-3", "chart-4", "chart-5"] as const;

export function ProfileSection(props: SignUpContext): JSX.Element {
  const { form, attempts } = props;
  return (
    <FieldSection title="forms.sign_up.profile">
      <form.Field name="birthDate" validators={{ onChange: ({ value }) => (value ? undefined : t("forms.sign_up.birth_date_required")) }}>
        {(field) => (
          <FieldRow label="forms.sign_up.birth_date" error={shownError(field().state.meta.errors, attempts())}>
            <BirthDatePicker name="signup-birth-date" value={() => field().state.value as string | null} onPick={(iso) => field().handleChange(iso)} />
          </FieldRow>
        )}
      </form.Field>
      <form.Field name="meetingTime">
        {(field) => (
          <FieldRow label="forms.sign_up.meeting_time">
            <TimeField {...timeFieldProps(field)} testID="signup-time" class="flex-row items-center self-start" style={{ ...fieldSurface(), minHeight: fieldHeight(), paddingHorizontal: design.space.field.side }} segmentClass="rounded-sm px-0.5 focus:bg-accent" />
          </FieldRow>
        )}
      </form.Field>
      <form.Field name="region">
        {(field) => (
          <FieldRow label="forms.sign_up.region">
            <SelectField
              name="signup-region"
              placeholder={t("forms.sign_up.pick_region")}
              items={REGIONS.map((r) => choice(r.value, t(r.title)))}
              value={() => field().state.value as string | null}
              onChange={(next) => field().handleChange(next as never)}
            />
          </FieldRow>
        )}
      </form.Field>
      <form.Field name="interests">
        {(field) => (
          <FieldRow label="forms.sign_up.interests">
            <ComboboxField
              name="signup-interests"
              placeholder={t("forms.sign_up.interests_placeholder")}
              items={INTERESTS.map((i) => choice(i.value, t(i.title)))}
              value={() => field().state.value as string[]}
              onChange={(next) => field().handleChange(next)}
            />
          </FieldRow>
        )}
      </form.Field>
      <form.Field name="plan" validators={{ onChange: ({ value }) => (value ? undefined : t("forms.sign_up.plan_required")) }}>
        {(field) => (
          <FieldRow label="forms.sign_up.plan" error={shownError(field().state.meta.errors, attempts())}>
            {PLANS.map((p) => (
              <RadioRow
                label={t(p.title)}
                testID={`signup-plan-${p.value}`}
                checked={() => field().state.value === p.value}
                onChange={(on) => on && field().handleChange(p.value)}
              />
            ))}
          </FieldRow>
        )}
      </form.Field>
      <form.Field name="age">
        {(field) => (
          <FieldRow label="forms.sign_up.age">
            <Slider {...sliderProps(field)} min={13} max={99} testID="signup-age" />
            <Hint text={`${field().state.value} ${t("forms.sign_up.years")}`} />
          </FieldRow>
        )}
      </form.Field>
    </FieldSection>
  );
}

export function PreferencesSection(props: SignUpContext): JSX.Element {
  const { form, attempts } = props;
  return (
    <FieldSection title="forms.sign_up.preferences">
      <form.Field name="newsletter">
        {(field) => (
          <SwitchRow
            label={t("forms.sign_up.newsletter")}
            name="signup-newsletter"
            checked={() => field().state.value as boolean}
            onChange={(on) => field().handleChange(on)}
          />
        )}
      </form.Field>
      <form.Field name="favoriteColor">
        {(field) => (
          <FieldRow label="forms.sign_up.color">
            <ColorPicker {...colorBinding(field)} testID="signup-color" />
            <Swatches color={() => field().state.value as string} onPick={(c) => field().handleChange(c)} />
            {() => (field().state.value ? <Muted testID="signup-color-hex">{field().state.value as string}</Muted> : null)}
          </FieldRow>
        )}
      </form.Field>
      <form.Field name="budget" validators={{ onChange: ({ value }) => budgetError(value) }}>
        {(field) => (
          <FieldRow label="forms.sign_up.budget" error={shownError(field().state.meta.errors, attempts())}>
            <NumberInput {...numberInputProps(field)} testID="signup-budget" inputStyle={numberInputStyle(fieldHeight())} />
          </FieldRow>
        )}
      </form.Field>
    </FieldSection>
  );
}

/** An empty color is no color: the picker takes null for it. */
function colorBinding(field: Parameters<typeof colorPickerProps>[0]) {
  return {
    get value(): string | null {
      return (field().state.value as string) || null;
    },
    onChange: (event: { value: string }) => field().handleChange(event.value),
  };
}

function Swatches(props: { color: () => string; onPick: (color: string) => void }): JSX.Element {
  return (
    <View class="flex-row items-center gap-3">
      {SWATCHES.map((name, index) => {
        const color = token(name);
        return (
          <Button variant="ghost" class="rounded-full" style={{ minHeight: 0, paddingHorizontal: 0, paddingVertical: 0 }} name={`Swatch ${index + 1}`} testID={`signup-swatch-${index + 1}`} onPress={() => props.onPick(color)}>
            <ColorSwatchOf color={color} selected={props.color() === color} />
          </Button>
        );
      })}
    </View>
  );
}

