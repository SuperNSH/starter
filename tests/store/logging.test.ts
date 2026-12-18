import { expect, test } from "nsh/test";
import { openHarness, row, waitRow } from "./read";

test("log_tail_keeps_the_last_lines_and_their_levels", async () => {
  const app = await openHarness({});
  await app.press("id:b-log-clear");
  await app.press("id:b-log");
  await waitRow(app, "log", /^\[info\] info line \/ \[warn\] warn line \/ \[error\] error line$/);
  await app.press("id:b-log-clear");
  await waitRow(app, "log", /^$/);
});

test("the_ring_keeps_five_hundred_lines", async () => {
  const app = await openHarness({});
  await app.press("id:b-log-clear");
  for (let i = 0; i < 170; i += 1) await app.press("id:b-log");
  await waitRow(app, "log-count", /^500\|warn line$/);
});

test("the_engine_log_line_is_parsed", async () => {
  const app = await openHarness({});
  expect(row(app, "log-parse")).toBe("info:hello world:1794472205123|null|error");
});

test("the_log_file_is_read_back_where_the_host_writes_one", async () => {
  const app = await openHarness({});
  const file = row(app, "logfile");
  if (file === "no log file") {
    await app.press("id:b-read-logfile");
    await waitRow(app, "logfile-tail", /^empty$/);
    return;
  }
  await app.press("id:b-read-logfile");
  await waitRow(app, "logfile-tail", /\[info\] file line/);
  expect(file).toContain("app.log");
});
