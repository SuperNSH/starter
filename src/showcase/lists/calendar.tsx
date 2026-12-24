import { computed, Image, signal, token, View } from "nsh";
import type { JSX } from "nsh";
import { Calendar } from "nsh/base";
import type { CalendarEntry } from "nsh/base";
import { Text, View as Box } from "nsh";
import { t } from "nsh/i18n";
import { CHEVRON_LEFT, CHEVRON_RIGHT, svgUri } from "../../ui/Icons";
import { Muted, SectionTitle } from "../../ui/Text";
import * as design from "../../ui/Design";

const OPENING = "2026-11-12";

function calendarLabel(entry: CalendarEntry): string {
  const months = t("lists.calendar.months").split(",");
  const short = t("lists.calendar.months_short").split(",");
  const weekdays = t("lists.calendar.weekdays").split(",");
  switch (entry.kind) {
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

function calendarItem(entry: CalendarEntry): JSX.Element {
  if (entry.kind === "previous" || entry.kind === "next") {
    return <Image src={svgUri(entry.kind === "previous" ? CHEVRON_LEFT : CHEVRON_RIGHT)} style={{ width: design.icon.chevron, height: design.icon.chevron, tintColor: token("foreground") }} />;
  }
  return <Text class={entry.today ? "text-sm font-semibold" : "text-sm"}>{calendarLabel(entry)}</Text>;
}

export function CalendarView(): JSX.Element {
  const picked = signal<string | null>(OPENING);
  const status = computed(() => {
    const day = picked();
    if (day === null) return t("lists.calendar.pick_day");
    return t("lists.calendar.selected_day", { day });
  });
  return (
    <View class="gap-3">
      <SectionTitle>{t("lists.calendar.title")}</SectionTitle>
      <Muted>{t("lists.calendar.note")}</Muted>
      <Calendar
        testID="calendar"
        value={picked() ?? undefined}
        renderItem={(entry: CalendarEntry) => (
          <Box class="items-center justify-center" style={{ width: design.demo.calendarArrow, height: design.demo.calendarArrow }}>
            {calendarItem(entry)}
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
