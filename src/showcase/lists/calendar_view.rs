use chrono::NaiveDate;
use nsh_base::{CalendarEntry, CalendarItemKind, CalendarValue, Date, Matcher, calendar, theme};
use nsh_core::prelude::*;
use rust_i18n::t;

use super::{heading, note};
use crate::store::locale;

fn nth_of(key: &'static str, n: usize) -> String {
    let names = locale::text(key)();
    names.split(',').nth(n).unwrap_or("?").trim().to_owned()
}

fn opening_day() -> NaiveDate {
    NaiveDate::from_ymd_opt(2026, 11, 12).unwrap()
}

fn calendar_item(entry: CalendarEntry) -> impl IntoElement {
    let today = entry.today;
    let outside = entry.outside;
    let label = move || match entry.kind {
        CalendarItemKind::Previous => "‹".to_owned(),
        CalendarItemKind::Next => "›".to_owned(),
        CalendarItemKind::MonthToggle => {
            let month = nth_of("lists.calendar.months", entry.month.max(1) as usize - 1);
            t!(
                "lists.calendar.month_year",
                month = month,
                year = entry.year
            )
            .to_string()
        }
        CalendarItemKind::Month => nth_of(
            "lists.calendar.months_short",
            entry.month.max(1) as usize - 1,
        ),
        CalendarItemKind::YearToggle | CalendarItemKind::Year => entry.year.to_string(),
        CalendarItemKind::Weekday => {
            nth_of("lists.calendar.weekdays", entry.value.clamp(0, 6) as usize)
        }
        CalendarItemKind::Day => entry.value.to_string(),
    };
    text(label)
        .text_sm()
        .style_when(move || today, |s| s.font_weight(FontWeight::SEMIBOLD))
        .style_when(move || outside, |s| s.opacity(0.4))
}

fn schedule_note(value: Signal<Date>) -> impl IntoElement {
    let line = move || {
        locale::app_locale();
        match value.get() {
            Date::Single(Some(day)) => t!("lists.calendar.selected_day", day = day).to_string(),
            Date::Single(None) => t!("lists.calendar.pick_day").to_string(),
            Date::Range(start, end) => match (start, end) {
                (Some(start), Some(end)) => {
                    t!("lists.calendar.selected_range", start = start, end = end).to_string()
                }
                (Some(start), None) => t!("lists.calendar.range_from", start = start).to_string(),
                _ => t!("lists.calendar.pick_range").to_string(),
            },
        }
    };
    text(line)
        .test_id("calendar-status")
        .text_sm()
        .text_color(move || theme().muted_foreground)
}

#[component]
pub fn CalendarDemo() -> impl IntoElement {
    let value = signal(Date::from(opening_day()));
    view()
        .flex_1()
        .gap_2()
        .pb_4()
        .child(heading("lists.calendar.title").child(note("lists.calendar.note")))
        .child(
            calendar()
                .value(move || CalendarValue::Controlled(value.get()))
                .disabled_matcher(Matcher::DayOfWeek(vec![0, 6]))
                .header_class("flex-row items-center gap-1 px-1 py-2")
                .item_class(
                    "h-9 rounded-md text-sm items-center justify-center \
                     hover:bg-accent/50 selected:bg-primary selected:text-primary-foreground \
                     disabled:opacity-40",
                )
                .render_item(|entry: &CalendarEntry| calendar_item(entry.clone()))
                .on_change(move |day: &Date| value.set(*day))
                .max_w(px(360.0))
                .p_2()
                .rounded_lg()
                .border_1()
                .border_color(move || theme().border)
                .bg(move || theme().card),
        )
        .child(schedule_note(value))
}
