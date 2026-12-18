import { computed, signal, View } from "nsh";
import type { JSX } from "nsh";
import { Calendar } from "nsh/base";
import type { CalendarEntry } from "nsh/base";
import { Text, View as Box } from "nsh";
import { t } from "nsh/i18n";
import { Muted, SectionTitle } from "../../ui/Text";

const OPENING = "2026-11-12";

function calendarLabel(entry: CalendarEntry): string {
  const months = t("lists.calendar.months").split(",");
  const short = t("lists.calendar.months_short").split(",");
  const weekdays = t("lists.calendar.weekdays").split(",");
  switch (entry.kind) {
    case "previous":
      return "‹";
    case "next":
      return "›";
    case "monthToggle":
      return t("lists.calendar.month_year", { month: months[entry.month - 1], year: entry.year });
    case "month":
      return short[entry.month - 1];
    case "weekday":
      return weekdays[entry.value];
    default:
      return String(entry.value);
  }
}

export function CalendarView(): JSX.Element {
  const picked = signal<string | null>(OPENING);
  const status = computed(() => {
    const day = picked();
    if (day === null) return t("lists.calendar.pick_day");
    return t("lists.calendar.selected_day", { day });
  });
  return (
    <View class="flex-1 gap-3">
      <SectionTitle>{t("lists.calendar.title")}</SectionTitle>
      <Muted>{t("lists.calendar.note")}</Muted>
      <Calendar
        testID="calendar"
        value={picked() ?? undefined}
        renderItem={(entry: CalendarEntry) => (
          <Box class="items-center justify-center" style={{ width: 32, height: 32 }}>
            <Text class={entry.today ? "text-sm font-semibold" : "text-sm"}>{calendarLabel(entry)}</Text>
          </Box>
        )}
        defaultMonth="2026-11-01"
        disabledMatcher={(date: string) => {
          const day = new Date(`${date}T00:00:00Z`).getUTCDay();
          return day === 0 || day === 6;
        }}
        onChange={(event) => picked.set(typeof event.value === "string" ? event.value : null)}
      />
      {() => <Muted testID="calendar-status">{status()}</Muted>}
    </View>
  );
}
