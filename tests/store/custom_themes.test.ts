import { expect, test } from "nsh/test";
import { openHarness, row, waitRow } from "./read";

test("a_new_theme_is_saved_under_a_unique_name", async () => {
  const app = await openHarness({});
  await app.press("id:b-custom-new-dark");
  await app.press("id:b-custom-new-dark");
  await waitRow(app, "custom", /^Harness dark\/dark,Harness dark 2\/dark$/);
});

test("a_custom_theme_can_be_chosen_for_its_mode", async () => {
  const app = await openHarness({});
  await app.press("id:b-custom-new-dark");
  await app.press("id:b-theme-dark-harness");
  await app.waitUntil(() => /^theme-/.test(row(app, "modes").split("|")[3] ?? ""), { timeout: 5000 });
});

test("deleting_the_chosen_theme_falls_back_to_default", async () => {
  const app = await openHarness({});
  await app.press("id:b-custom-new-dark");
  await app.press("id:b-theme-dark-harness");
  await app.press("id:b-custom-delete-harness");
  await waitRow(app, "custom", /^$/);
  await app.waitUntil(() => row(app, "modes").split("|")[3] === "default", { timeout: 5000 });
});

test("an_imported_terminal_theme_joins_the_list", async () => {
  const app = await openHarness({});
  await app.press("id:b-import-ghostty");
  await waitRow(app, "custom", /^harness-ghostty\/dark$/);
  await waitRow(app, "importer", /^ok$/);
});

test("a_bad_import_is_refused_with_its_error", async () => {
  const app = await openHarness({});
  await app.press("id:b-import-bad");
  await waitRow(app, "importer", /^error:theme\.import$/);
  expect(row(app, "custom")).toBe("");
});

test("saved_themes_load_at_launch", async () => {
  const saved = JSON.stringify([{ id: "theme-1-1", name: "Saved", mode: "light", tokens: { primary: "#2255aa" } }]);
  const app = await openHarness({ "app.themes.v1": saved });
  await waitRow(app, "custom", /^Saved\/light$/);
});
