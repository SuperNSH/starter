import { expect, test } from "nsh/test";
import { openHarness, row, waitRow } from "./read";

const OK = { "https://httpbin.org/ok": { status: 200, body: "{}" } };
const FAIL = { "https://httpbin.org/fail": { error: "refused by the test" } };

test("connectivity_follows_the_network_and_the_probe", async () => {
  const plain = await openHarness({}, { network: OK });
  expect(row(plain, "net")).toBe('Online|Unknown|{"kind":"notChecked"}');
  await plain.press("id:b-connectivity");
  await waitRow(plain, "net", /^Online\|Unknown\|{"kind":"off"}$/);
  await plain.setNetworkState({ kind: "none" });
  await waitRow(plain, "net", /^Offline\|None\|/);

  const reachable = await openHarness(
    { "app.config": '{"schema_version":2,"connectivity_probe_url":"https://httpbin.org/ok"}' },
    { network: OK },
  );
  await reachable.press("id:b-connectivity");
  await waitRow(reachable, "net", /^Online\|Unknown\|{"kind":"reachable","ms":\d+}$/);

  const unreachable = await openHarness(
    { "app.config": '{"schema_version":2,"connectivity_probe_url":"https://httpbin.org/fail"}' },
    { network: FAIL },
  );
  expect(row(unreachable, "net")).toBe('Online|Unknown|{"kind":"notChecked"}');
  await unreachable.press("id:b-connectivity");
  await waitRow(unreachable, "net", /^Offline\|Unknown\|{"kind":"unreachable","why":"refused by the test"}$/);
  expect(reachable.requests().filter((request) => request.url.startsWith("https://httpbin.org/")).length).toBe(1);
  expect(unreachable.requests().filter((request) => request.url.startsWith("https://httpbin.org/")).length).toBe(1);
});

test("a_probe_result_does_not_survive_a_network_change", async () => {
  const app = await openHarness({ "app.config": '{"schema_version":2,"connectivity_probe_url":"https://httpbin.org/ok"}' }, { network: OK });
  await app.press("id:b-connectivity");
  await waitRow(app, "net", /"reachable"/);
  await app.setNetworkState({ kind: "wifi" });
  await waitRow(app, "net", /^Online\|Wifi\|{"kind":"notChecked"}$/);
});
