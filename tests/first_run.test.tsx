import { expect, open, test } from "nsh/test";

const GATE = "./fixtures/shell/gate.tsx";

test("first_run_once_only", async () => {
  const app = await open(GATE, { clock: { time: 0 } });
  await app.waitFor("text:Welcome to nsh-starter");

  await app.type("id:first-run-name", "Bo");
  await app.press("role:button[Get started]");
  await app.waitFor("text:Past the welcome");

  const stored = app.storage();
  const marker = stored["app.first_run_done"];
  expect(marker === undefined ? false : marker.startsWith("first-run-")).toBe(true);
  const config = stored["app.config"] ?? "";
  expect(config.includes('"display_name":"Bo"')).toBe(true);

  const again = await open(GATE, { clock: { time: 0 }, storage: stored });
  await again.waitFor("text:Past the welcome");
  expect(again.shows("Welcome to nsh-starter")).toBe(false);
});

test("first_run_keeps_the_rest_of_the_config", async () => {
  const storage = { "app.config": '{"schema_version":1,"palette":"gruvbox","theme":"system"}' };
  const app = await open(GATE, { clock: { time: 0 }, storage });
  await app.waitFor("text:Welcome to nsh-starter");
  await app.type("id:first-run-name", "Cy");
  await app.press("role:button[Get started]");
  await app.waitFor("text:Past the welcome");
  const config = app.storage()["app.config"] ?? "";
  expect(config.includes('"display_name":"Cy"')).toBe(true);
  expect(config.includes('"palette":"gruvbox"')).toBe(true);
});
