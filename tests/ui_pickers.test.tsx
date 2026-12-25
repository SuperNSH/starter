import { expect, open, test } from "nsh/test";
import type { App } from "nsh/test";

const NOON_19_DEC_2026 = Date.UTC(2026, 11, 19, 12);

function primaryRgb(app: App): number[] {
  const hex = app.viewStyle("id:primary-swatch")!.backgroundColor!;
  return [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255);
}

function nativeOf(app: App, selector: string): { name: string; props: Record<string, unknown> } {
  const native = app.nativeProps(selector)!;
  return { name: native.name, props: native.props as Record<string, unknown> };
}

async function start(platform: "macos" | "ios" | "android" = "macos"): Promise<App> {
  return open("./ui_pickers_app.tsx", { platform, width: 900, height: 2400, clock: { time: NOON_19_DEC_2026 } });
}

test("the_drawn_stepper_steps_and_greys_the_end_it_reached", async () => {
  const app = await start();
  expect(app.texts()).toContain("seats 2");
  await app.press("id:seats-increment");
  expect(app.texts()).toContain("seats 3");
  expect(app.accessibility("id:seats-increment")!.disabled).toBe(true);
  expect(app.accessibility("id:seats-decrement")!.disabled).toBe(false);
  await app.press("id:seats-decrement");
  await app.press("id:seats-decrement");
  await app.press("id:seats-decrement");
  expect(app.texts()).toContain("seats 0");
  expect(app.accessibility("id:seats-decrement")!.disabled).toBe(true);
});

test("the_drawn_stepper_is_a_rounded_pill_of_the_ios_size_on_touch", async () => {
  const desk = await start();
  expect(desk.layout("id:seats")).toMatchObject({ width: 85, height: 34 });
  const phone = await start("android");
  expect(phone.layout("id:seats")).toMatchObject({ width: 115, height: 46 });
  expect(phone.viewStyle("id:seats")!.cornerRadii).toEqual([8, 8, 8, 8]);
});

test("the_stepper_is_native_on_ios_tinted_primary_unless_native_is_false", async () => {
  const app = await start("ios");
  const native = nativeOf(app, "id:seats");
  expect(native.name).toBe("starter.kit-stepper");
  expect(native.props.value).toBe(2);
  expect(native.props.max).toBe(3);
  expect(native.props.tint).toEqual(primaryRgb(app));
  expect(app.shows("id:seats-increment")).toBe(false);
  expect(app.shows("id:seats-drawn-increment")).toBe(true);
  await app.nativeEvent("id:seats", "change", { value: 3 });
  expect(app.texts()).toContain("seats 3");
});

test("a_number_field_steps_with_the_stepper_within_its_bounds", async () => {
  const app = await start();
  expect(app.texts()).toContain("count none");
  await app.press("id:count-stepper-increment");
  expect(app.texts()).toContain("count 1");
  const ios = await start("ios");
  expect(nativeOf(ios, "id:count-stepper").name).toBe("starter.kit-stepper");
});

test("the_date_picker_opens_an_ios_calendar_from_its_pill_and_closes_on_a_pick", async () => {
  const app = await start();
  expect(app.accessibility("id:due")!.name).toBe("Due");
  expect(app.texts()).toContain("Pick a date");
  await app.press("id:due");
  await app.waitFor("id:due-calendar");
  expect(app.texts()).toContain("December 2026");
  await app.press("id:due-calendar-day-2026-12-24");
  expect(app.texts()).toContain("due 2026-12-24");
  await app.waitFor("id:due-calendar", { state: "gone" });
  expect(app.texts()).toContain("Dec 24, 2026");
});

test("the_date_picker_is_the_native_compact_one_on_ios_unless_native_is_false", async () => {
  const app = await start("ios");
  expect(app.texts()).toContain("Pick a date");
  await app.press("id:due");
  await app.press("id:due-calendar-day-2026-12-24");
  const native = nativeOf(app, "id:due");
  expect(native.name).toBe("starter.kit-date");
  expect(native.props.style).toBe("compact");
  expect(native.props.tint).toEqual(primaryRgb(app));
  await app.nativeEvent("id:due", "change", { value: Date.UTC(2027, 0, 2, 12) / 1000 });
  expect(app.texts()).toContain("due 2027-01-02");
  expect(nativeOf(app, "id:due").props.value).toBe(Date.UTC(2027, 0, 2, 12) / 1000);
  await app.press("id:due-drawn");
  await app.waitFor("id:due-drawn-calendar");
  expect(app.texts()).toContain("January 2027");
});

test("the_date_picker_is_drawn_on_android", async () => {
  const app = await start("android");
  expect(app.accessibility("id:due")!.role).toBe("button");
  expect(app.texts().filter((text) => text === "Pick a date").length).toBe(2);
  await app.press("id:due");
  await app.waitFor("id:due-calendar");
});

test("the_calendar_marks_the_pick_with_a_primary_circle_and_today_with_a_primary_ring", async () => {
  const app = await start();
  const primary = app.viewStyle("id:primary-swatch")!.backgroundColor;
  expect(app.viewStyle("id:cal-day-2026-12-19")!.backgroundColor).toBe(primary);
  expect(app.accessibility("id:cal-day-2026-12-19")!.selected).toBe(true);
  await app.press("id:cal-day-2026-12-03");
  expect(app.texts()).toContain("day 2026-12-03");
  expect(app.viewStyle("id:cal-day-2026-12-03")!.backgroundColor).toBe(primary);
  expect(app.viewStyle("id:cal-day-2026-12-19")!.backgroundColor).toBeUndefined();
  expect(app.viewStyle("id:cal-day-2026-12-19")!.borderColors?.[0]).toBe(primary);
  expect(app.spanStyle("text:19 >> nth=0")!.color).toBe(app.spanStyle("text:20 >> nth=0")!.color);
});

test("the_calendar_pages_months_with_its_chevrons", async () => {
  const app = await start();
  expect(app.texts()).toContain("December 2026");
  expect(app.texts()).toContain("SUN");
  await app.press("id:cal-next");
  expect(app.texts()).toContain("January 2027");
  await app.press("id:cal-day-2027-01-31");
  expect(app.texts()).toContain("day 2027-01-31");
  await app.press("id:cal-previous");
  expect(app.texts()).toContain("December 2026");
  await app.press("id:cal-previous");
  expect(app.texts()).toContain("November 2026");
});

test("a_12_hour_time_field_shows_am_pm_and_its_period_wheel_moves_the_hour", async () => {
  const app = await start();
  expect(app.texts()).toContain("9:30 AM");
  await app.press("id:evening");
  await app.waitFor("id:evening-period");
  await app.press("id:evening-period-PM");
  expect(app.texts()).toContain("evening 21:30");
  expect(app.texts()).toContain("9:30 PM");
  await app.press("id:evening-hour-12");
  expect(app.texts()).toContain("evening 12:30");
  expect(app.texts()).toContain("12:30 PM");
});

test("a_time_field_without_an_hour_cycle_follows_the_users_setting", async () => {
  for (const [cycle, shown] of [["h23", "09:30"], ["h12", "9:30 AM"]] as const) {
    const app = await open("./ui_pickers_app.tsx", { platform: "macos", width: 900, height: 2400, clock: { time: NOON_19_DEC_2026 }, localeSettings: { hourCycle: cycle } });
    expect(app.shows(`id:evening-user >> text:${shown}`)).toBe(true);
  }
});

test("the_system_time_picker_takes_the_hour_cycle", async () => {
  const app = await start("ios");
  expect(nativeOf(app, "id:evening-native").props.hourCycle).toBe("h12");
});

test("the_time_field_picks_an_hour_and_a_minute_from_its_wheels", async () => {
  const app = await start();
  expect(app.texts()).toContain("--:--");
  await app.press("id:start");
  await app.waitFor("id:start-hour");
  await app.press("id:start-hour-14");
  expect(app.texts()).toContain("start 14:00");
  await app.press("id:start-minute-30");
  expect(app.texts()).toContain("start 14:30");
  expect(app.accessibility("id:start-minute-30")!.selected).toBe(true);
});
