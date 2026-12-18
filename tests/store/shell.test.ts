import { expect, test } from "nsh/test";
import { openHarness, row, stored, waitRow } from "./read";

test("the_shell_state_toggles_and_counts", async () => {
  const app = await openHarness({});
  expect(row(app, "shell")).toBe("true|false|false|false|false|0");
  await app.press("id:b-rail");
  await app.press("id:b-palette-open");
  await app.press("id:b-command-bar");
  await app.press("id:b-command-bar");
  expect(row(app, "shell")).toBe("true|true|true|false|false|2");
});

test("the_rail_persists_through_the_config", async () => {
  const app = await openHarness({});
  await app.press("id:b-rail");
  await app.waitUntil(() => stored(app, "app.config").includes('"sidebar_collapsed":true'), { timeout: 5000 });
  const again = await openHarness(app.storage());
  await again.press("id:b-rail-restore");
  await waitRow(again, "shell", /^true\|true\|/);
  await again.press("id:b-rail");
  await again.waitUntil(() => stored(again, "app.config").includes('"sidebar_collapsed":false'), { timeout: 5000 });
});

test("lifecycle_follows_the_system", async () => {
  const app = await openHarness({});
  expect(row(app, "phase")).toBe("active");
  await app.setLifecycle("inactive");
  await waitRow(app, "phase", /^inactive$/);
  await app.setLifecycle("background");
  await waitRow(app, "phase", /^backgrounded$/);
  await app.setLifecycle("active");
  await waitRow(app, "phase", /^active$/);
});

test("hotkey_status_round_trips", async () => {
  const app = await openHarness({});
  expect(row(app, "hotkey")).toBe("notRegistered");
  await app.press("id:b-hotkey");
  await waitRow(app, "hotkey", /^mod\+shift\+k registered$/);
});

test("locale_switch_persists_and_translates", async () => {
  const app = await openHarness({});
  expect(row(app, "locale")).toBe("|Off (no probe URL in the config)|Diagnostics");
  await app.press("id:b-locale-zh");
  await waitRow(app, "locale", /^zh-CN\|/);
  expect(row(app, "locale")).not.toContain("Off (no probe URL");
  await app.waitUntil(() => stored(app, "app.config").includes('"locale":"zh-CN"'), { timeout: 5000 });
  const again = await openHarness(app.storage());
  expect(row(again, "locale").split("|")[0]).toBe("zh-CN");
});

test("the_last_route_is_saved_and_restored", async () => {
  const app = await openHarness({});
  await app.press("id:b-open-items");
  await app.waitUntil(() => stored(app, "app.config").includes('"last_route":"items"'), { timeout: 5000 });
  const again = await openHarness(app.storage());
  expect(row(again, "nav")).toBe("items");
});
