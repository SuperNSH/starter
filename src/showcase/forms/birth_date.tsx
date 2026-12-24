import { DatePicker } from "nsh/base";
import type { CalendarEntry } from "nsh/base";
import { Image, Text, token, View } from "nsh";
import type { Accessor, JSX } from "nsh";
import { t } from "nsh/i18n";
import { CHEVRON_LEFT, CHEVRON_RIGHT, svgUri } from "../../ui/Icons";
import { dropdownSurface, dropdownSurfaceProps, PopupTriggerFrame } from "../../ui/Popups";
import * as design from "../../ui/Design";

const WEEKDAYS = ["ui.pickers.weekday.0", "ui.pickers.weekday.1", "ui.pickers.weekday.2", "ui.pickers.weekday.3", "ui.pickers.weekday.4", "ui.pickers.weekday.5", "ui.pickers.weekday.6"] as const;
const MONTHS = ["ui.pickers.month.1", "ui.pickers.month.2", "ui.pickers.month.3", "ui.pickers.month.4", "ui.pickers.month.5", "ui.pickers.month.6", "ui.pickers.month.7", "ui.pickers.month.8", "ui.pickers.month.9", "ui.pickers.month.10", "ui.pickers.month.11", "ui.pickers.month.12"] as const;

function cellLabel(item: CalendarEntry): string {
  switch (item.kind) {
    case "weekday":
      return t(WEEKDAYS[((item.value % 7) + 7) % 7]);
    case "monthToggle":
    case "month":
      return t(MONTHS[((item.value - 1) % 12 + 12) % 12]);
    default:
      return String(item.value);
  }
}

export function slashDate(iso: string): string {
  return iso.split("T")[0].replaceAll("-", "/");
}

export interface BirthDatePickerProps {
  name: string;
  value: Accessor<string | null>;
  onPick: (iso: string) => void;
}

export function BirthDatePicker(props: BirthDatePickerProps): JSX.Element {
  return (
    <DatePicker
      accessibilityLabel={props.name}
      cleanable
      value={props.value()}
      onChange={(event) => {
        const next = event.value;
        if (typeof next === "string" && next.length > 0) props.onPick(next.split("T")[0]);
      }}
      renderItem={(item) => (
        <View class="items-center justify-center" style={{ width: design.demo.calendarArrow, height: design.demo.calendarArrow }}>
          {item.kind === "previous" || item.kind === "next" ? (
            <Image src={svgUri(item.kind === "previous" ? CHEVRON_LEFT : CHEVRON_RIGHT)} style={{ width: design.icon.chevron, height: design.icon.chevron, tintColor: token("foreground") }} />
          ) : (
            <Text class="text-xs text-popover-foreground">{cellLabel(item)}</Text>
          )}
        </View>
      )}
      {...dropdownSurfaceProps()}
      offset={design.space.popup.menu}
      popupStyle={[dropdownSurface(), { width: design.layout.calendarPopup }]}
      trigger={<PopupTriggerFrame testID={props.name} summary={props.value() ? slashDate(props.value() as string) : t("forms.sign_up.pick_date")} chevron />}
    />
  );
}
