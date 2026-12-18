import { expect, open, test } from "nsh/test";
import type { App } from "nsh/test";
import { shortSha } from "../src/showcase/remote_screen/queries";

const FIXTURE = "{\"package\":{\"id\":\"com.example.nshstarter.remote\",\"name\":\"Remote screen\",\"version\":\"9.9.9\",\"build\":7,\"sha256\":\"0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef\",\"bytes\":123456,\"path\":\"packages/remote-screen/.nsh/out/x.nshpkg\"},\"signature\":{\"release_key_id\":\"0000000000000000\",\"root_key_id\":\"1111111111111111\",\"certified_apps\":\"com.example.nshstarter.*\",\"cert_days\":90,\"min_runtime\":\"0.4.0\"},\"revocation\":{\"sequence\":4,\"package_revoked\":true,\"verify_error\":\"error revoked: package 0123456789abcdef\"}}";

function app(raw: string): Promise<App> {
  return open("./remote_screen_app.tsx", {
    platform: "macos",
    width: 900,
    height: 1600,
    clock: {},
    storage: {},
    modules: { "fs/promises": { readFile: async () => raw } } as never,
  });
}

test("the_status_page_reports_the_delivery_and_its_revocation_flips", async () => {
  const opened = await app(FIXTURE);
  await opened.waitFor("id:remote-screen-status >> text:Verified");
  await opened.waitFor("text:/build 7/");
  await opened.press("text:Apply revocation list");
  await opened.waitFor("id:remote-screen-status >> text:Revoked");
  await opened.waitFor("text:/refused from now on/");

  const unlisted = FIXTURE.replace('"package_revoked":true', '"package_revoked":false').replace(
    "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
    "abc123",
  );
  const second = await app(unlisted);
  await second.waitFor("text:abc123");
  await second.press("text:Apply revocation list");
  await second.waitFor("text:/does not name this build/");
  expect(second.count("id:remote-screen-status >> text:Verified")).toBe(1);
});

test("a_missing_delivery_record_says_not_built", async () => {
  const opened = await app("{");
  await opened.waitFor("id:remote-screen-status >> text:Not built");
  expect(opened.count("text:Apply revocation list")).toBe(1);
});

test("shortens_long_hashes_and_keeps_short_ones", () => {
  expect(shortSha("abc123")).toBe("abc123");
  expect(shortSha("0123456789abcdef0123456789abcdef")).toMatch(/^0123456789ab…[0-9a-f]{6}$/);
});
