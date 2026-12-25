import { Image, View, token } from "nsh";
import type { JSX } from "nsh";
import { svgUri } from "./Icons";

const VIEW = 100;
const CORNER = 0.22;
const LETTERS =
  "M14.36 0.34Q11.38 0.34 8.76-0.57Q6.13-1.47 4.37-3.47Q2.60-5.46 2.06-8.69L7.39-8.69Q7.90-7.06 9.01-6.13Q10.12-5.21 11.63-4.85Q13.15-4.49 14.70-4.49Q16.09-4.49 17.33-4.85Q18.56-5.21 19.38-6.05Q20.20-6.89 20.20-8.27Q20.20-9.32 19.76-9.98Q19.32-10.63 18.54-11.07Q17.77-11.51 16.67-11.76Q15.62-12.10 14.41-12.35Q13.19-12.60 12.01-12.89Q10.84-13.19 9.79-13.65Q8.44-14.11 7.20-14.72Q5.96-15.33 5.06-16.21Q4.16-17.09 3.61-18.40Q3.07-19.70 3.07-21.50Q3.07-23.56 3.76-25.05Q4.45-26.54 5.61-27.51Q6.76-28.48 8.21-29.02Q9.66-29.57 11.24-29.82Q12.81-30.07 14.24-30.07Q17.01-30.07 19.30-29.15Q21.59-28.22 23.06-26.29Q24.53-24.36 24.74-21.34L19.66-21.34Q19.49-22.76 18.65-23.62Q17.81-24.49 16.55-24.89Q15.29-25.28 13.82-25.28Q12.81-25.28 11.82-25.12Q10.84-24.95 10.06-24.53Q9.28-24.11 8.80-23.42Q8.32-22.72 8.32-21.67Q8.32-20.75 8.78-20.05Q9.24-19.36 10.06-18.90Q10.88-18.44 12.01-18.06Q13.48-17.47 15.23-17.18Q16.97-16.88 18.52-16.38Q20.03-15.96 21.32-15.35Q22.60-14.74 23.52-13.88Q24.44-13.02 24.97-11.78Q25.49-10.54 25.49-8.82Q25.49-6.30 24.59-4.56Q23.69-2.81 22.11-1.72Q20.54-0.63 18.54-0.15Q16.55 0.34 14.36 0.34M34.36 0L29.23 0L29.23-22.13L34.02-22.13L34.31-19.32Q35.20-20.50 36.37-21.17Q37.55-21.84 38.85-22.16Q40.15-22.47 41.29-22.47Q44.44-22.47 46.26-21.08Q48.09-19.70 48.85-17.39Q49.60-15.08 49.60-12.22L49.60 0L44.48 0L44.48-11.38Q44.48-12.60 44.31-13.76Q44.14-14.91 43.66-15.83Q43.18-16.76 42.29-17.30Q41.41-17.85 39.94-17.85Q38.14-17.85 36.88-16.88Q35.62-15.92 34.99-14.30Q34.36-12.68 34.36-10.63";
const SQUARE = { x: 68.94, y: 52.27, size: 12.6 };

const letters = `<path transform="translate(16.4 64.87)" d="${LETTERS}" fill="currentColor"/>`;
const svg = (box: string, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">${body}</svg>`;
const LETTERS_SRC = svgUri(svg(`0 0 ${VIEW} ${VIEW}`, letters));

export const MARK_GLYPH: string = svg(
  "17 17 66 66",
  `${letters}<rect x="${SQUARE.x}" y="${SQUARE.y}" width="${SQUARE.size}" height="${SQUARE.size}" fill="currentColor"/>`,
);

export interface BrandMarkProps {
  size: number;
  testID?: string;
}

export function BrandMark(props: BrandMarkProps): JSX.Element {
  const at = (part: number) => (part / VIEW) * props.size;
  return (
    <View
      testID={props.testID}
      class="shrink-0 overflow-hidden"
      style={{ width: props.size, height: props.size, borderRadius: props.size * CORNER, backgroundColor: token("foreground") }}
    >
      <Image src={LETTERS_SRC} style={{ width: props.size, height: props.size, tintColor: token("background") }} />
      <View
        style={{
          position: "absolute",
          left: at(SQUARE.x),
          top: at(SQUARE.y),
          width: at(SQUARE.size),
          height: at(SQUARE.size),
          backgroundColor: token("primary"),
        }}
      />
    </View>
  );
}
