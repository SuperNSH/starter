import { token, View } from "nsh";
import type { JSX } from "nsh";
import { t, type TranslationKey } from "nsh/i18n";
import { ComboboxField, SelectField, choice } from "../../ui/Select";
import { ColorPickerOf } from "../../ui/Color";
import { TimeFieldOf } from "../../ui/Pickers";
import { BirthDatePicker } from "./birth_date";
import { NumberField } from "../../ui/Number";
import { SliderControl } from "../../ui/Slider";
import { Caption } from "../../ui/Text";
import { SwitchRow } from "../../ui/Controls";
import { HintLine } from "../../ui/Form";
import { SwatchButton } from "../../ui/Swatches";
import { FieldRow, FieldSection, RadioChoices, type RadioChoice } from "./chrome";
import { FieldGrid } from "../../ui/Columns";
import { shownError, type SignUpContext } from "./signup_form";
import { budgetError } from "./rules";
import { numberInputProps } from "nsh-form";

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
const PLANS: RadioChoice[] = [
  { value: "free", title: "forms.sign_up.plan.free" },
  { value: "pro", title: "forms.sign_up.plan.pro" },
  { value: "team", title: "forms.sign_up.plan.team" },
];
const SWATCHES = ["chart-1", "chart-2", "chart-3", "chart-4", "chart-5"] as const;

export function ProfileSection(props: SignUpContext): JSX.Element {
  const { form, attempts } = props;
  return (
    <FieldSection title="forms.sign_up.profile">
      <FieldGrid>
        <form.Field name="birthDate" validators={{ onChange: ({ value }) => (value ? undefined : t("forms.sign_up.birth_date_required")) }}>
          {(field) => (
            <FieldRow label="forms.sign_up.birth_date" error={shownError(field().state.meta.errors, attempts())}>
              <BirthDatePicker name={t("forms.sign_up.birth_date")} testID="signup-birth-date" value={() => field().state.value as string | null} onPick={(iso) => field().handleChange(iso)} />
            </FieldRow>
          )}
        </form.Field>
        <form.Field name="meetingTime">
          {(field) => (
            <FieldRow label="forms.sign_up.meeting_time">
              <TimeFieldOf
                name={t("forms.sign_up.meeting_time")}
                testID="signup-time"
                value={() => (field().state.value as string | null) ?? ""}
                onChange={(next) => field().handleChange(next)}
              />
            </FieldRow>
          )}
        </form.Field>
        <form.Field name="region">
          {(field) => (
            <FieldRow label="forms.sign_up.region">
              <SelectField
                name={t("forms.sign_up.region")}
                testID="signup-region"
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
                name={t("forms.sign_up.interests")}
                testID="signup-interests"
                multiple
                placeholder={t("forms.sign_up.interests_placeholder")}
                items={INTERESTS.map((i) => choice(i.value, t(i.title)))}
                value={() => field().state.value as string[]}
                onChange={(next) => field().handleChange(next)}
              />
            </FieldRow>
          )}
        </form.Field>
        <form.Field name="plan">
          {(field) => (
            <FieldRow label="forms.sign_up.plan">
              <RadioChoices
                name={t("forms.sign_up.plan")}
                testID="signup-plan"
                choices={PLANS}
                value={() => field().state.value as string}
                onPick={(plan) => field().handleChange(plan)}
              />
            </FieldRow>
          )}
        </form.Field>
        <form.Field name="age">
          {(field) => (
            <FieldRow label="forms.sign_up.age">
              <SliderControl
                name={t("forms.sign_up.age")}
                value={() => field().state.value as number}
                onChange={(next) => field().handleChange(next)}
                min={13}
                max={99}
                testID="signup-age"
              />
              <HintLine hint={`${field().state.value} ${t("forms.sign_up.years")}`} />
            </FieldRow>
          )}
        </form.Field>
      </FieldGrid>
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
            testID="signup-newsletter"
            checked={() => field().state.value as boolean}
            onChange={(on) => field().handleChange(on)}
          />
        )}
      </form.Field>
      <FieldGrid>
        <form.Field name="favoriteColor">
          {(field) => (
            <FieldRow label="forms.sign_up.color">
              <ColorPickerOf value={() => shownColor(field().state.value as string)} onChange={(color) => field().handleChange(color)} testID="signup-color" />
              <ColorChoices color={() => shownColor(field().state.value as string)} onPick={(c) => field().handleChange(c)} />
              <Caption testID="signup-color-hex" class="font-mono">{shownColor(field().state.value as string).slice(0, HEX_LENGTH)}</Caption>
            </FieldRow>
          )}
        </form.Field>
        <form.Field name="budget" validators={{ onChange: ({ value }) => budgetError(value) }}>
          {(field) => (
            <FieldRow label="forms.sign_up.budget" error={shownError(field().state.meta.errors, attempts())}>
              <NumberField
                ref={numberInputProps(field).ref}
                onFocus={numberInputProps(field).onFocus}
                onBlur={numberInputProps(field).onBlur}
                name={t("forms.sign_up.budget")}
                value={() => field().state.value as number | null}
                onChange={(next) => field().handleChange(next)}
                placeholder="0"
                min={null}
                max={null}
                testID="signup-budget"
              />
            </FieldRow>
          )}
        </form.Field>
      </FieldGrid>
    </FieldSection>
  );
}

const HEX_LENGTH = "#rrggbb".length;

function shownColor(picked: string): string {
  return picked === "" ? token(SWATCHES[0]) : picked;
}

function ColorChoices(props: { color: () => string; onPick: (color: string) => void }): JSX.Element {
  return (
    <View class="flex-row items-center gap-2">
      {SWATCHES.map((name, index) => (
        <SwatchButton
          color={token(name)}
          name={t("forms.sign_up.swatch", { n: index + 1 })}
          testID={`signup-swatch-${index + 1}`}
          selected={props.color() === token(name)}
          onPress={() => props.onPick(token(name))}
        />
      ))}
    </View>
  );
}
