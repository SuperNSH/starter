import { expect, test } from "nsh/test";
import { openHarness, row, stored, waitRow } from "./read";

test("config_migration_roundtrip", async () => {
  const app = await openHarness({ "app.config": '{"name":"Ada","dark":true}' });
  expect(row(app, "config")).toContain("v2|Ada|dark|default");
  await waitRow(app, "log", /config saved \(app\.config\) for Ada/);
  await app.waitUntil(() => stored(app, "app.config").includes('"schema_version":2'), { timeout: 5000 });
  const storedConfig = stored(app, "app.config");
  expect(storedConfig).toContain('"display_name":"Ada"');
  expect(storedConfig).toContain('"theme":"dark"');
});

test("migrate_maps_schema_zero_fields", async () => {
  const app = await openHarness({});
  expect(row(app, "migrate").split("|").slice(10, 14).join("|")).toBe("2|Bo|system|off");
});

test("schema_one_telemetry_never_becomes_remote", async () => {
  const app = await openHarness({});
  const parts = row(app, "migrate").split("|");
  expect(parts.slice(0, 3).join("|")).toBe("local|off|2");
  expect(parts[17]).toBe("off");
});

test("a_partial_document_reads_real_defaults", async () => {
  const app = await openHarness({});
  expect(row(app, "migrate").split("|").slice(3, 7).join("|")).toBe("system|default|system|off");
});

test("a_newer_schema_is_refused", async () => {
  const app = await openHarness({});
  expect(row(app, "migrate").split("|").slice(7, 10).join("|")).toBe("invalid|The config is from a newer build|schema 99 is newer than this build's 2");
});

test("the_config_shapes_that_do_not_fit_are_refused", async () => {
  const app = await openHarness({});
  expect(row(app, "migrate").split("|").slice(14, 17).join("|")).toBe("invalid|invalid|invalid");
});

test("config_quarantine_and_lints", async () => {
  const newer = '{"schema_version":99,"display_name":"Zed","hologram":true}';
  const app = await openHarness({ "app.config": newer });
  expect(row(app, "flags")).toBe('unreadable=true quarantined=schema 99 is newer than this build\'s 2 lints=info: No display name is set (display_name)');
  expect(stored(app, "app.config")).toBe(newer);
  expect(stored(app, "app.config.quarantine")).toContain("hologram");
  expect(row(app, "config").split("|")[1]).toBe("");
  const odd = await openHarness({ "app.config": '{"schema_version":2,"display_name":"","theme":"sepia","palette":"neon"}' });
  expect(row(odd, "flags")).toBe(
    'unreadable=false quarantined=- lints=info: No display name is set (display_name); warning: Unknown theme "sepia"; following the system (theme); warning: Unknown palette "neon"; drawing with Default (palette)',
  );
});

test("flags_unknown_keys_and_bad_values", async () => {
  const app = await openHarness({});
  expect(row(app, "validate").split("|").slice(0, 3).join("|")).toBe("0|theme,palette,crash_report_endpoint|error");
});

test("flags_empty_and_oversized_names", async () => {
  const app = await openHarness({});
  expect(row(app, "validate").split("|").slice(3).join("|")).toBe("info|display_name|warning|0|display_name,telemetry_endpoint");
});

test("a_write_goes_through_to_storage_and_the_bus", async () => {
  const app = await openHarness({});
  await app.press("id:b-locale-zh");
  await app.waitUntil(() => stored(app, "app.config").includes('"locale":"zh-CN"'), { timeout: 5000 });
  expect(row(app, "config").split("|")[8]).toBe("zh-CN");
  expect(row(app, "events")).toContain("app.config");
});
