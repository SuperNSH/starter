import { expect, test } from "nsh/test";
import { ASK, batteryLine, SIMULATED, Simulated, volumeLine } from "../src/showcase/system/source";
import { addWidget, defaultBoard, defaultSize, missing, moveBy, parseBoard, removeWidget, resizeWidget, sizeOf, deduplicated } from "../src/showcase/system/catalog";
import { HISTORY, latest, liveMetrics, rate, recordSample, simulatedMetrics, stepMetrics } from "../src/showcase/system/metrics";
import { createSystemModel } from "../src/showcase/system/state";
import { monthGrid, weatherAt } from "../src/showcase/system/widgets";
import { digital, handAngles } from "../src/showcase/system/clock";

const TAU = Math.PI * 2;

test("levels_are_clamped_and_a_nan_is_refused", () => {
  const s = new Simulated();
  expect(s.apply({ kind: "volume", level: 140 })).toBe(null);
  expect(s.read().volume).toBe(100);
  expect(s.apply({ kind: "brightness", level: -5 })).toBe(null);
  expect(s.read().brightness).toBe(0);
  expect(s.apply({ kind: "volume", level: Number.NaN })).not.toBe(null);
  expect(s.read().volume).toBe(100);
});

test("raising_the_volume_unmutes", () => {
  const s = new Simulated();
  s.apply({ kind: "muted", on: true });
  expect(volumeLine(s.read())).toBe("Muted");
  s.apply({ kind: "volume", level: 30 });
  expect(volumeLine(s.read())).toBe("30%");
});

test("the_battery_drains_and_charges_within_its_range", () => {
  const s = new Simulated();
  s.tick(10);
  expect(batteryLine(s.read())).toBe("70%");
  s.apply({ kind: "charging", on: true });
  s.tick(5);
  expect(batteryLine(s.read())).toBe("75% · Charging");
  s.tick(100);
  expect(batteryLine(s.read())).toBe("100% · Full");
});

test("bluetooth_and_dnd_wait_for_the_go_ahead", () => {
  const s = new Simulated();
  expect(s.capability("bluetooth")).toEqual(ASK);
  expect(s.paired().length).toBe(0);
  expect(s.apply({ kind: "bluetooth", on: true })).not.toBe(null);
  s.allow("bluetooth");
  expect(s.capability("bluetooth")).toEqual(SIMULATED);
  expect(s.paired().length).toBe(2);
  expect(s.apply({ kind: "bluetooth", on: true })).toBe(null);
  expect(s.read().bluetooth).toBe(true);
  expect(s.capability("dnd")).toEqual(ASK);
});

test("low_power_is_unavailable_with_a_reason", () => {
  const s = new Simulated();
  expect(s.capability("volume")).toEqual(SIMULATED);
  const lowPower = s.capability("lowPower");
  expect(lowPower.kind).toBe("unavailable");
  expect(lowPower.kind === "unavailable" && lowPower.reason.length > 0).toBe(true);
});

test("the_history_stays_full_and_in_range", () => {
  let m = simulatedMetrics();
  expect(m.cpu.length).toBe(HISTORY);
  for (let i = 0; i < 200; i++) m = stepMetrics(m);
  expect(m.memory.length).toBe(HISTORY);
  expect(m.cpu.every((v) => v >= 2 && v <= 99)).toBe(true);
  expect(m.memory.every((v) => v >= 35 && v <= 85)).toBe(true);
  expect(m.down.every((v) => v >= 60)).toBe(true);
});

test("a_step_moves_the_window_by_one", () => {
  const before = simulatedMetrics();
  const after = stepMetrics(before);
  expect(after.cpu.slice(0, HISTORY - 1)).toEqual(before.cpu.slice(1));
});

test("runs_are_reproducible", () => {
  expect(stepMetrics(simulatedMetrics())).toEqual(stepMetrics(simulatedMetrics()));
});

test("a_live_history_fills_from_the_machines_samples", () => {
  let m = liveMetrics();
  expect(m.live).toBe(true);
  expect(m.cpu.length).toBe(0);
  for (let i = 0; i < HISTORY + 5; i++) m = recordSample(m, { cpu: i, memory: 50.04, down: 1, up: 2 });
  expect(m.cpu.length).toBe(HISTORY);
  expect(latest(m.cpu)).toBe(HISTORY + 4);
  expect(Math.abs(latest(m.memory) - 50) < 0.5).toBe(true);
  expect(simulatedMetrics().live).toBe(false);
});

test("a_tick_without_a_sampler_simulates_one_sample", () => {
  const sys = createSystemModel(new Simulated(), false);
  const before = sys.metrics();
  sys.tick();
  expect(sys.metrics()).toEqual(stepMetrics(before));
});

test("rates_switch_units_at_a_thousand", () => {
  expect(rate(240)).toBe("240 KB/s");
  expect(rate(1850)).toBe("1.9 MB/s");
});

test("the_catalog_offers_what_the_board_lacks", () => {
  const board = defaultBoard();
  expect(missing(board)).toEqual(["Network"]);
  const added = addWidget(board, "Network");
  expect(addWidget(added, "Network")).toBe(added);
  expect(missing(added).length).toBe(0);
  expect(missing(removeWidget(added, "Clock"))).toEqual(["Clock"]);
});

test("moves_are_held_within_the_board", () => {
  const board = defaultBoard();
  expect(moveBy(board, "Clock", -1)).toBe(board);
  const moved = moveBy(board, "Clock", 1);
  expect(moved.widgets[1].kind).toBe("Clock");
  const last = moveBy(moved, "Clock", 50);
  expect(last.widgets[last.widgets.length - 1].kind).toBe("Clock");
});

test("a_resize_sticks_and_a_round_trip_keeps_it", () => {
  const board = resizeWidget(defaultBoard(), "Cpu", "L");
  expect(sizeOf(board, "Cpu")).toBe("L");
  expect(parseBoard(JSON.stringify(board))).toEqual(board);
  expect(defaultSize("Cpu")).toBe("S");
});

test("a_stored_duplicate_is_dropped", () => {
  const board = deduplicated({
    widgets: [
      { kind: "Clock", size: "S" },
      { kind: "Clock", size: "L" },
    ],
  });
  expect(board.widgets).toEqual([{ kind: "Clock", size: "S" }]);
});

test("the_month_grid_starts_on_monday", () => {
  const grid = monthGrid(Date.UTC(1970, 0, 15));
  expect(grid[0]).toEqual([null, null, null, 1, 2, 3, 4]);
  expect(grid.length).toBe(5);
  expect(grid[4][5]).toBe(31);
  expect(monthGrid(Date.UTC(2021, 1, 1)).length).toBe(4);
});

test("the_weather_swings_over_the_day", () => {
  const night = weatherAt(3 * 3_600_000);
  const afternoon = weatherAt(15 * 3_600_000);
  expect(afternoon.temp > night.temp).toBe(true);
  expect(afternoon.sky).toBe("system.weather.partly_cloudy");
});

test("the_time_of_day_wraps_at_midnight", () => {
  expect(digital(0)).toBe("00:00:00");
  expect(digital(65_000)).toBe("00:01:05");
  expect(digital(86_400_000 + 3_723_999)).toBe("01:02:03");
});

test("the_hands_point_where_a_clock_does", () => {
  expect(handAngles(0)).toEqual([0, 0, 0]);
  const [h, m, s] = handAngles(10_830_000);
  expect(Math.abs(s - TAU / 2) < 1e-5).toBe(true);
  expect(Math.abs(m - (TAU * 0.5) / 60) < 1e-5).toBe(true);
  expect(h > TAU / 4 && h < TAU / 4 + 0.01).toBe(true);
});
