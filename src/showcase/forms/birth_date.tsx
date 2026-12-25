import type { Accessor, JSX } from "nsh";
import { t } from "nsh/i18n";
import { DatePickerOf } from "../../ui/Pickers";

export interface BirthDatePickerProps {
  name: string;
  testID?: string;
  value: Accessor<string | null>;
  onPick: (iso: string) => void;
}

export function BirthDatePicker(props: BirthDatePickerProps): JSX.Element {
  return (
    <DatePickerOf
      name={props.name}
      testID={props.testID ?? props.name}
      placeholder={t("forms.sign_up.pick_date")}
      value={props.value}
      onChange={(iso) => {
        if (iso !== null) props.onPick(iso);
      }}
    />
  );
}
