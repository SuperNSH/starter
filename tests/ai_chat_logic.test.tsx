import { expect, test } from "nsh/test";
import { modelOf, replyFor, tokensOf } from "../src/showcase/ai_chat/model";
import { inline, parse, plain, preview } from "../src/showcase/ai_chat/markdown";
import type { Span } from "../src/showcase/ai_chat/markdown";
import { clockTime, titleFromPrompt } from "../src/showcase/ai_chat/state";

function span(text: string, bold: boolean, italic: boolean, code: boolean): Span {
  return { text, style: { bold, italic, code } };
}

test("tokens_join_back_into_the_text", () => {
  for (let attempt = 0; attempt < 2; attempt++) {
    for (const prompt of ["Write a Rust function", "Plan my weekend", "Show me markdown"]) {
      const text = replyFor(prompt, attempt).text;
      expect(tokensOf(text).join("")).toBe(text);
    }
  }
  expect(tokensOf("a b\n\nc")).toEqual(["a ", "b", "\n", "\n", "c"]);
});

test("keywords_pick_the_reply_and_attempts_vary_it", () => {
  expect(replyFor("Write a Rust function", 0).text).toContain("```rust");
  expect(replyFor("rust", 0).text).not.toBe(replyFor("rust", 1).text);
  expect(replyFor("Plan my weekend", 0).text).toContain("1. ");
});

test("an_error_prompt_fails_once_then_recovers", () => {
  const first = replyFor("Trigger an error", 0);
  expect(first.failsAfter).not.toBeNull();
  expect(first.failsAfter!).toBeLessThan(tokensOf(first.text).length);
  expect(replyFor("Trigger an error", 1).failsAfter).toBeNull();
});

test("an_unknown_model_is_the_default", () => {
  expect(modelOf("nope").id).toBe("swift");
  expect(modelOf("atlas").id).toBe("atlas");
});

test("inline_markers_style_their_runs", () => {
  expect(inline("a **b** *c* `d*e`")).toEqual([
    span("a ", false, false, false),
    span("b", true, false, false),
    span(" ", false, false, false),
    span("c", false, true, false),
    span(" ", false, false, false),
    span("d*e", false, false, true),
  ]);
});

test("a_lone_star_and_snake_case_stay_text", () => {
  expect(plain(inline("2 * 3 = 6"))).toBe("2 * 3 = 6");
  expect(inline("snake_case_name").length).toBe(1);
});

test("an_unclosed_marker_styles_the_rest_while_streaming", () => {
  expect(inline("so **bol")).toEqual([span("so ", false, false, false), span("bol", true, false, false)]);
});

test("headings_lists_and_paragraphs", () => {
  const blocks = parse("# Title\nOne\ntwo\n\n- a\n- b\n\n3. c\n4. d\n### Small");
  expect(blocks.length).toBe(5);
  expect(blocks[0]).toMatchObject({ kind: "heading", level: 1 });
  expect(blocks[1]).toEqual({ kind: "paragraph", spans: inline("One two") });
  expect(blocks[2]).toMatchObject({ kind: "bullets" });
  expect((blocks[2] as { items: Span[][] }).items.length).toBe(2);
  expect(blocks[3]).toMatchObject({ kind: "numbered", start: 3 });
  expect((blocks[3] as { items: Span[][] }).items.length).toBe(2);
  expect(blocks[4]).toMatchObject({ kind: "heading", level: 3 });
});

test("fenced_code_keeps_its_lines_and_language", () => {
  const blocks = parse("Look:\n```rust\nfn a() {\n    *b\n}\n```\nDone");
  expect(blocks[1]).toEqual({ kind: "code", lang: "rust", code: "fn a() {\n    *b\n}", closed: true });
  expect(blocks[2]).toEqual({ kind: "paragraph", spans: inline("Done") });
});

test("an_open_fence_is_a_code_block_still_arriving", () => {
  expect(parse("```\nlet x")).toEqual([{ kind: "code", lang: "", code: "let x", closed: false }]);
});

test("a_preview_is_the_first_block_without_markers", () => {
  expect(preview("## Big **news**\n\nmore")).toBe("Big news");
  expect(preview("- *one*\n- two")).toBe("one");
  expect(preview("")).toBe("");
});

test("seven_hashes_or_no_space_is_not_a_heading", () => {
  expect(parse("####### x")[0]).toMatchObject({ kind: "paragraph" });
  expect(parse("#tag")[0]).toMatchObject({ kind: "paragraph" });
});

test("titles_come_from_the_first_line_cut_at_a_word", () => {
  expect(titleFromPrompt("Plan my weekend\nplease")).toBe("Plan my weekend");
  expect(titleFromPrompt("Write a Rust function that reverses every word")).toBe("Write a Rust function that…");
});

test("clock_time_reads_hours_and_minutes", () => {
  expect(clockTime(0)).toBe("00:00");
  expect(clockTime((13 * 60 + 5) * 60000)).toBe("13:05");
});
