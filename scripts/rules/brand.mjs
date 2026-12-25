const EXEMPT = [
  { rules: ["spacing", "numbers", "corners"], path: "src/ui/Design.ts", why: "the file that defines the values" },
  { rules: ["numbers", "type", "weights", "corners"], path: "src/ui/Art.tsx", why: "drawn miniatures of windows" },
  { rules: ["numbers", "type", "weights", "corners"], path: "src/ui/ThemeArt.tsx", why: "drawn theme previews" },
  { rules: ["numbers", "corners"], path: "src/ui/AppIcon.tsx", why: "drawn icon tiles" },
  { rules: ["motion"], path: "src/ui/Sheet.tsx", why: "sheets and drawers slide" },
  { rules: ["motion"], path: "src/showcase/overlays/view/sheet.tsx", why: "sheets and drawers slide" },
  { rules: ["motion"], path: "src/showcase/motion/", why: "the motion demo moves things on purpose" },
];

const STEPS = new Set(["0", "1", "2", "3", "4", "6", "8", "12", "16", "24", "32"]);
const RHYTHM = "p|px|py|ps|pe|pt|pr|pb|pl|m|mx|my|ms|me|mt|mr|mb|ml|gap|gap-x|gap-y|space-x|space-y";
const BOX = "size|h|w|min-h|min-w|max-h|max-w";
const SPACING = new RegExp(`^(?:${RHYTHM})-(\\d+(?:\\.\\d+)?)$`);
const HALF_BOX = new RegExp(`^(?:${BOX})-\\d*\\.5$`);
const FIXED_SPACING = new RegExp(`^(?:${RHYTHM})-(?:px|\\[-?\\d*\\.?\\d+(?:px|rem)\\])$`);
const TEXT_SIZE = /^text-(?:[2-9]xl|\[\d[^\]]*\])(?:\/.+)?$/;
const WEIGHT = /^font-(?:thin|extralight|light|bold|extrabold|black|\[\d[^\]]*\])$/;
const LINE_OR_LETTER = /^(?:leading|tracking)-/;
const ROUNDED = /^rounded(?:$|-)/;
const ROLE = /^rounded(?:-(?:t|b|l|r|s|e|tl|tr|bl|br|ss|se|es|ee))?-(?:full|none|\(--radius-(?:control|control-inner|chip|card|card-inner|overlay|overlay-inner)\))$/;
const SHADOW = /^shadow(?:$|-)/;
const SHADOW_ROLE = /^shadow-(?:raised|overlay|none)$/;
const MOVES = /^(?:scale|translate)-/;
const STATE_VARIANT = /(?:^|[-[])(?:hover|active|selected|starting|ending)(?:$|[\]=:])/;
const STATE_CONTEXT = /(?:(?:hover|active|selected|starting|ending)_?class(?:name)?\s*[=:]|_(?:start|end)(?:_class)?\s*=|\b(?:hover(?:ed)?|active|selected)(?:\(\))?\s*\?)[^;]*$/i;

const STRING = /"((?:\\.|[^"\\\n])*)"|'((?:\\.|[^'\\\n])*)'|`((?:\\.|[^`\\])*)`/g;

function split(token) {
  const parts = [];
  let depth = 0;
  let from = 0;
  for (let at = 0; at < token.length; at++) {
    if (token[at] === "[" || token[at] === "(") depth++;
    else if (token[at] === "]" || token[at] === ")") depth--;
    else if (token[at] === ":" && depth === 0) {
      parts.push(token.slice(from, at));
      from = at + 1;
    }
  }
  return { variants: parts, utility: token.slice(from).replace(/^!?-?/, "").replace(/!$/, "") };
}

export function utilities(text) {
  const found = [];
  for (const match of text.matchAll(STRING)) {
    const body = (match[1] ?? match[2] ?? match[3]).replace(/\$\{[^}]*\}/g, " ");
    const tokens = body.split(/\s+/).filter(Boolean);
    const before = text.slice(text.lastIndexOf("\n", match.index) + 1, match.index);
    const classes = /class\w*\s*[=:(]\s*[{(]?\s*$/i.test(before) || tokens.filter((t) => /^[a-z!-][\w:/.[\]()%-]*-/.test(t)).length > 0;
    const state = STATE_CONTEXT.test(before);
    const line = text.slice(0, match.index).split("\n").length;
    for (const token of tokens) found.push({ ...split(token), classes, state, line });
  }
  return found;
}

export const badSpacing = (u) => {
  const step = u.utility.match(SPACING)?.[1];
  return (step !== undefined && !STEPS.has(step)) || HALF_BOX.test(u.utility) || FIXED_SPACING.test(u.utility);
};
export const badType = (u) => TEXT_SIZE.test(u.utility) || LINE_OR_LETTER.test(u.utility) || (u.classes && u.utility === "uppercase");
export const badWeight = (u) => WEIGHT.test(u.utility);
export const badCorner = (u) => u.classes && ROUNDED.test(u.utility) && !ROLE.test(u.utility);
export const badShadow = (u) => u.classes && SHADOW.test(u.utility) && !SHADOW_ROLE.test(u.utility);
export const badMotion = (u) => MOVES.test(u.utility) && (u.state || u.variants.some((v) => STATE_VARIANT.test(v)));

function values(text, property) {
  const found = [];
  const pattern = new RegExp(`(?<![\\w-])(${property})(?::|=\\{)([^,;{}\\n]*)`, "g");
  for (const match of text.matchAll(pattern)) {
    const bare = match[2].replace(/(["'])(?:\\.|(?!\1).)*\1/g, "");
    const numbers = [...bare.matchAll(/(?<![\w.])\d+(?:\.\d+)?(?![\w])/g)].map((n) => Number(n[0]));
    found.push({ line: text.slice(0, match.index).split("\n").length, property: match[1], value: match[2].trim(), numbers });
  }
  return found;
}

const SPACE_PROPERTY = "(?:padding|margin)(?:Top|Bottom|Left|Right|Horizontal|Vertical|Start|End)?|gap|rowGap|columnGap";

const STEP_POINTS = new Set([0, 1, 2, 3, 4, 8, 12, 16, 24, 32, 48, 64, 96, 128]);

export const spaceNumbers = (text) => values(text, SPACE_PROPERTY).filter((v) => v.numbers.some((n) => !STEP_POINTS.has(n)));
export const sizeNumbers = (text) => values(text, "fontSize").filter((v) => v.numbers.length > 0);
export const weightNumbers = (text) => values(text, "fontWeight").filter((v) => v.numbers.length > 0);
export const radiusNumbers = (text) => values(text, "border(?:Top|Bottom)?(?:Left|Right|Start|End)?Radius").filter((v) => /^-?\d/.test(v.value) && v.numbers.some((n) => n > 2));

const allowed = (rule, file) => EXEMPT.some((e) => e.rules.includes(rule) && (e.path.endsWith("/") ? file.startsWith(e.path) : file === e.path));

export function brandRules({ files, report }) {
  const parsed = files.map(({ name, text }) => ({ name, text, classes: utilities(text) }));
  const find = (rule, bad, styles = () => []) =>
    parsed
      .filter(({ name }) => !allowed(rule, name))
      .flatMap(({ name, text, classes }) => [
        ...classes.filter(bad).map((u) => `${name}:${u.line}: \`${[...u.variants, u.utility].join(":")}\``),
        ...styles(text).map((v) => `${name}:${v.line}: \`${v.property}: ${v.value}\``),
      ]);

  return [
    report(
      "spacing classes are on the steps 0 1 2 3 4 6 8 12 16 24 32",
      "take the next larger step; where that makes a row too tall, use a minHeight from design.height with py-1 or py-0.",
      find("spacing", badSpacing),
    ),
    report(
      "text is 12, 14, 16, 18 or 20, with the line height and letter spacing of its size",
      "use a text component from src/ui/Text.tsx, or text-xs, -sm, -base, -lg, -xl; drop leading-*, tracking-* and uppercase. In a style object use design.font.*.",
      find("type", badType, sizeNumbers),
    ),
    report(
      "weights are font-normal, font-medium or font-semibold",
      "use one of those three classes, or design.weight.* in a style object.",
      find("weights", badWeight, weightNumbers),
    ),
    report(
      "corners are named by role",
      "use rounded-(--radius-control, -control-inner, -chip, -card, -card-inner, -overlay or -overlay-inner), rounded-full or rounded-none; in a style object design.radius.*.",
      find("corners", badCorner, radiusNumbers),
    ),
    report("shadows are shadow-raised, shadow-overlay or shadow-none", "use raised for something that sits on the page, overlay for what floats over it.", find("shadows", badShadow)),
    report(
      "nothing moves or changes size on hover, press or selection, and popups only fade",
      "drop the scale-* or translate-*; change colour or opacity (src/ui/State.ts). Only sheets and the motion demo move.",
      find("motion", badMotion),
    ),
    report(
      "padding, margin and gap in style objects are on the steps 4 8 12 16 24 32 48 64 96 128",
      "use design.space.*, design.height.* or design.layout.* (src/ui/Design.ts), or a step; 0 to 3 are allowed for insets and rules.",
      find("numbers", () => false, spaceNumbers),
    ),
  ];
}

export function brandReaders(expect) {
  const bad = (source, rule) => utilities(source).filter(rule).map((u) => u.utility);
  expect("spacing off the steps", bad('<View class="p-2 gap-5 -mt-1.5 hover:px-3.5 h-2.5 py-[5px] w-40" />', badSpacing), ["gap-5", "mt-1.5", "px-3.5", "h-2.5", "py-[5px]"]);
  expect("type off the scale", bad('<Text class="text-sm text-2xl text-[11px] leading-6 tracking-wide uppercase" />', badType), ["text-2xl", "text-[11px]", "leading-6", "tracking-wide", "uppercase"]);
  expect("weights", bad('"font-medium font-bold font-mono"', badWeight), ["font-bold"]);
  expect("corners", bad('<View class="rounded rounded-lg rounded-full rounded-(--radius-card) rounded-t-(--radius-overlay)" />; say("rounded")', badCorner), ["rounded", "rounded-lg"]);
  expect("shadows", bad('"shadow-raised shadow-lg dark:shadow-none"', badShadow), ["shadow-lg"]);
  expect("motion in state classes", bad('<View class="hover:scale-105 data-[selected]:translate-y-1 -translate-x-2" startingClass="opacity-0 scale-95" />', badMotion), ["scale-105", "translate-y-1", "scale-95"]);
  const style = "{ gap: 2, marginTop: -10, marginBottom: 16, padding: design.space.md * 2, paddingInner: 0.3, fontSize: small ? 12 : 14, fontWeight: 600, borderRadius: 8, borderTopLeftRadius: side / 2 }";
  expect("style spacing numbers", spaceNumbers(style).map((v) => v.property), ["marginTop"]);
  expect("style font sizes", sizeNumbers(style).map((v) => v.property), ["fontSize"]);
  expect("style font weights", weightNumbers(style).map((v) => v.property), ["fontWeight"]);
  expect("style radii", radiusNumbers(style).map((v) => v.property), ["borderRadius"]);
}
