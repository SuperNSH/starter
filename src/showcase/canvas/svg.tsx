import { Canvas, Image, Path2D, platform, token, View } from "nsh";
import type { CanvasRenderingContext2D } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import type { TranslationKey } from "nsh/i18n";
import * as design from "../../ui/Design";
import { svgUri } from "../../ui/Icons";
import { Stage } from "../../ui/Layout";
import { Caption as Hint } from "../../ui/Text";
import { Caption, Demo, seriesColor } from "./parts";

export interface Glyph {
  key: TranslationKey;
  d: string;
  stroked: boolean;
}

export const GLYPHS: Glyph[] = [
  {
    key: "canvas.svg.heart",
    d: "M12 21s-7-4.35-9.5-8.5C.5 8.5 3 4 7 4c2 0 3.5 1 5 3 1.5-2 3-3 5-3 4 0 6.5 4.5 4.5 8.5C19 16.65 12 21 12 21z",
    stroked: false,
  },
  {
    key: "canvas.svg.star",
    d: "M12 2l3.09 6.26L22 9.27l-5 4.87L18.18 21 12 17.27 5.82 21 7 14.14l-5-4.87 6.91-1.01z",
    stroked: false,
  },
  { key: "canvas.svg.check", d: "M20 6L9 17l-5-5", stroked: true },
];

export function badgeMarkup(): string {
  const primary = token("primary");
  const ink = token("primary-foreground");
  const chart2 = token("chart-2");
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48">' +
    '<rect x="2" y="2" width="44" height="44" rx="12" fill="' + primary + '"/>' +
    '<path d="M10 30 L20 18 L28 26 L38 12" fill="none" stroke="' + ink + '" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<circle cx="38" cy="12" r="4" fill="' + chart2 + '"/>' +
    "</svg>"
  );
}

export function drawGlyph(cx: CanvasRenderingContext2D, glyph: Glyph): void {
  const path = new Path2D(glyph.d);
  cx.save();
  cx.scale(30 / 24, 30 / 24);
  if (glyph.stroked) {
    cx.strokeStyle = seriesColor(1);
    cx.lineWidth = 2.5;
    cx.lineCap = "round";
    cx.lineJoin = "round";
    cx.stroke(path);
  } else {
    cx.fillStyle = seriesColor(1);
    cx.fill(path, "nonzero");
  }
  cx.restore();
}

function Tile(props: { label: string; children: JSX.Element }): JSX.Element {
  return (
    <View class="flex-1 items-center gap-2">
      <Stage class="items-center justify-center" style={{ width: design.height.listRow.touch, height: design.height.listRow.touch }}>
        {props.children}
      </Stage>
      <Hint>{props.label}</Hint>
    </View>
  );
}

export function SvgDemo(): JSX.Element {
  return (
    <Demo title={t("canvas.svg.title")}>
      <View class="flex-row items-center gap-3">
        <Tile label={t("canvas.svg.badge")}>
          <Image src={svgUri(badgeMarkup())} style={{ width: 40, height: 40 }} />
        </Tile>
        {GLYPHS.map((glyph) => (
          <Tile label={t(glyph.key)}>
            <Canvas style={{ width: 30, height: 30 }} draw={(cx) => drawGlyph(cx, glyph)} />
          </Tile>
        ))}
      </View>
      <Caption
        testID="svg-note"
        text={() => t(platform.os === "web" ? "canvas.svg.note_web" : "canvas.svg.note_native")}
      />
    </Demo>
  );
}
