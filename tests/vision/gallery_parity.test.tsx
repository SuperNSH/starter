// The gallery sections added for parity with the GPUI starter, for the
// vision pass: each one filtered to the top through the navigator's
// search, then captured on a phone in both appearances. Run on a real
// target so the screenshots draw:
// `nsh test --target macos vision/gallery_parity.test.tsx`.
import { open, test } from "nsh/test";

const OUT = "docs/evidence/gallery/vision";
const TEST_TIMEOUT = 300_000;

/** Each section's search, and the file name its capture takes. */
const SECTIONS: Array<[string, string]> = [
  ["kbd", "keys-tags"],
  ["split dropdown", "button-groups"],
  ["icon lucide", "icons-labels"],
  ["toolbar mixed", "toolbar"],
  ["rating", "ratings"],
  ["input group", "input-groups"],
  ["token", "tokens"],
  ["combobox limit", "pickers"],
  ["description list", "descriptions"],
  ["focus trap", "focus-trap"],
  ["go to line", "editor"],
  ["stream", "stream"],
  ["lazy", "company-list"],
  ["tree keyboard", "trees-tables"],
  ["underline", "tab-styles"],
  ["candlestick", "charts"],
  ["color browser", "theme-colors"],
  ["shimmer", "shimmer"],
  ["empty state", "empty-states"],
  ["banner", "alerts"],
  ["circular", "rings"],
];

for (const scheme of ["light", "dark"] as const) {
  test(`gallery parity sections, ${scheme}, phone`, async () => {
    const app = await open("../..", { colorScheme: scheme });
    await app.press("label:UI gallery");
    await app.waitFor("id:gallery-search");
    for (const [query, name] of SECTIONS) {
      await app.clear("id:gallery-search");
      await app.type("id:gallery-search", query);
      await app.wait(300);
      await app.screenshot(`${OUT}/parity-${name}-${scheme}-phone.png`);
    }
  }, TEST_TIMEOUT);
}
