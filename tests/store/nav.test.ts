import { expect, test } from "nsh/test";
import { HOME, fromUrl, parse } from "../../src/app/routes";

test("deep_links_parse_into_routes", () => {
  expect(parse([])).toBe(HOME);
  expect(parse(["settings"])).toBe("settings");
  expect(parse(["diagnostics"])).toBe("diagnostics");
  expect(parse(["nope"])).toBeNull();
  expect(parse(["settings", "extra"])).toBeNull();
  expect(fromUrl("nsh-starter://settings")).toBe("settings");
  expect(fromUrl("other://settings")).toBeNull();
});
