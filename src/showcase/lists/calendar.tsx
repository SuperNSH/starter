import { computed, signal, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { CalendarOf } from "../../ui/Pickers";
import { Caption, Muted, SectionTitle } from "../../ui/Text";

const OPENING = "2026-11-12";

function weekend(date: string): boolean {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  return day === 0 || day === 6;
}

export function CalendarView(): JSX.Element {
  const picked = signal<string | null>(OPENING);
  const status = computed(() => t("lists.calendar.selected_day", { day: picked() ?? OPENING }));
  return (
    <View class="gap-3">
      <SectionTitle>{t("lists.calendar.title")}</SectionTitle>
      <CalendarOf testID="calendar" value={picked} isDisabled={weekend} />
      {() => <Muted testID="calendar-status">{status()}</Muted>}
      <Caption>{t("lists.calendar.note")}</Caption>
    </View>
  );
}
