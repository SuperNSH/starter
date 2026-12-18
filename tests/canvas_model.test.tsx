import { expect, test } from "nsh/test";
import { insideMarquee } from "../src/showcase/canvas/graph";
import { IMAGE_HEIGHT, TEXT_HEIGHT, cropFits, outlineFits } from "../src/showcase/canvas/text_image";

test("a_marquee_selects_a_node_it_only_crosses", () => {
  const node: [number, number] = [100, 100];
  expect(insideMarquee(node, [[180, 90], [190, 130]])).toBe(true);
  expect(insideMarquee(node, [[190, 130], [110, 105]])).toBe(true);
  expect(insideMarquee(node, [[200, 90], [260, 130]])).toBe(false);
});

test("the_shipped_height_has_room_for_the_crop", () => {
  expect(cropFits(400, IMAGE_HEIGHT)).toBe(true);
});

test("the_shipped_height_has_room_for_the_outline", () => {
  expect(outlineFits(TEXT_HEIGHT)).toBe(true);
});
