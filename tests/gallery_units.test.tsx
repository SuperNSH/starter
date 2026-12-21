import { expect, test } from "nsh/test";
import { matches } from "../src/showcase/gallery/view/format";
import { nextFocus } from "../src/showcase/gallery/view/focus_trap";
import { goToLine, largeText, LARGE_LINES } from "../src/showcase/gallery/view/code_editor";
import { makeCompanies, rowsByIndustry } from "../src/showcase/gallery/view/company_list";
import { risingDays } from "../src/showcase/gallery/view/charts";
import { highlight } from "../src/showcase/gallery/view/icons_labels";
import { kbdLabel } from "../src/showcase/gallery/view/keys_tags";
import { limited } from "../src/showcase/gallery/view/pickers_more";
import { band } from "../src/showcase/gallery/view/shimmer";
import { stage } from "../src/showcase/gallery/view/stepper";
import { chunkLen, splitBlocks } from "../src/showcase/gallery/view/stream";
import { matchingTokens } from "../src/showcase/gallery/view/theme_colors";
import { pieces } from "../src/showcase/gallery/view/tokens";
import { arcShare, ringArc } from "../src/showcase/gallery/view/rings";

test("every_query_word_must_match_the_title_or_words", () => {
  expect(matches("design docs", "Design system", "docs")).toBe(true);
  expect(matches("design xyz", "Design system", "docs")).toBe(false);
});

test("the_focus_wraps_at_both_ends", () => {
  expect(nextFocus(2, 3, false)).toBe(0);
  expect(nextFocus(0, 3, true)).toBe(2);
});

test("the_large_text_has_its_lines", () => {
  expect(largeText().split("\n").length).toBe(10000);
});

test("go_to_line_takes_a_line_of_the_text_only", () => {
  expect(goToLine("a\nb", 3)).toBeNull();
  expect(goToLine("a\nb", 0)).toBeNull();
  expect(goToLine("a\nb", 2)!.text).toBe("b");
});

test("rows_group_the_loaded_matches_under_their_industries", () => {
  const rows = rowsByIndustry(makeCompanies(10));
  const headers = rows.filter((row) => row.kind === "header");
  expect(headers.length).toBeGreaterThan(0);
  expect(rows[0].kind).toBe("header");
});

test("a_day_rises_when_it_closes_at_or_above_its_open", () => {
  expect(risingDays([[10, 12, 9, 10]])).toBe(1);
  expect(risingDays([[10, 12, 9, 9]])).toBe(0);
});

test("every_match_is_marked_ignoring_case", () => {
  expect(highlight("Doc", "DOC")).toEqual([["Doc", true]]);
});

test("shortcuts_read_as_the_platform_writes_them", () => {
  expect(kbdLabel("cmd-shift-p", true)).toBe("⌘⇧P");
  expect(kbdLabel("cmd-shift-p", false)).toBe("Ctrl+Shift+P");
});

test("choices_past_the_limit_are_dropped", () => {
  expect(limited(["a", "b", "c", "d"], 3)).toEqual(["a", "b", "c"]);
});

test("the_band_travels_across_and_off_the_text", () => {
  expect(band(0, 240, 48)).toBe(-48);
  expect(band(1, 240, 48)).toBe(240);
});

test("steps_before_the_current_are_done", () => {
  expect(stage(0, 2)).toBe("done");
  expect(stage(2, 2)).toBe("current");
  expect(stage(3, 2)).toBe("upcoming");
});

test("blocks_split_at_blank_lines_outside_fences", () => {
  expect(splitBlocks("a\n\nb\n\n```\nx\n\ny\n```")).toEqual(["a", "b", "```\nx\n\ny\n```"]);
});

test("chunks_are_five_to_nineteen_characters", () => {
  for (let seed = 0; seed < 1000; seed++) {
    const n = chunkLen(seed);
    expect(n >= 5 && n <= 19).toBe(true);
  }
});

test("the_search_keeps_matching_tokens_under_their_category", () => {
  const groups = matchingTokens("chart");
  expect(groups.length).toBe(1);
  expect(groups[0].tokens).toContain("chart-1");
});

test("references_become_tokens_and_the_rest_stays_text", () => {
  const parts = pieces("Hi @ada and $x");
  expect(parts.filter((p) => p.kind === "token").map((p) => p.label)).toEqual(["@ada", "$x"]);
  expect(parts[0]).toEqual({ kind: "text", text: "Hi " });
});

test("the_arc_covers_its_share_of_the_circle", () => {
  expect(arcShare(25, 100)).toBe(0.25);
});

test("the_ring_arc_ends_where_its_share_ends", () => {
  const path = (share: number) => decodeURIComponent(ringArc(share)).match(/d="([^"]+)"/)![1];
  expect(path(0.25)).toBe("M48 4A44 44 0 0 1 92.00 48.00");
  expect(path(0.75)).toBe("M48 4A44 44 0 1 1 4.00 48.00");
});
