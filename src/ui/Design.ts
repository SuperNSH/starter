import { platform } from "nsh";

export interface Sized {
  desktop: number;
  touch: number;
}

export interface Blur {
  radius: number;
  saturate: number;
}

export interface Shadow {
  x: number;
  y: number;
  blur: number;
}

const per = (desktop: number, touch: number): Sized => ({ desktop, touch });
const soft = (y: number, blur: number): Shadow => ({ x: 0, y, blur });
const ios = platform.os === "ios";

export function sized(size: Sized): number {
  return platform.desktop ? size.desktop : size.touch;
}

export function blurFilter(blur: Blur): string {
  return `blur(${blur.radius}px) saturate(${blur.saturate})`;
}

export const radius = { control: 8, inner: 4, media: 6, panel: 10, card: 14, overlay: 14, step: 2, pill: 999 };

export const border = { hairline: 1, strong: 2 };

export const focus = { width: 2, offset: 2, inset: -2 };

export const weight = { regular: 400, medium: 500, semibold: 600 } as const;

const type = { caption: 12, body: 14, heading: 16, lead: 18, title: 20 } as const;

export const font = {
  ...type,
  control: per(type.body, type.heading),
  button: { small: per(type.body, type.body), medium: per(type.body, type.heading), large: per(type.heading, type.lead) },
  wheel: per(type.heading, type.title),
};

export const icon = {
  tiny: 12,
  small: 14,
  medium: 16,
  large: 20,
  tab: 22,
  mark: per(14, 16),
  compact: per(14, 18),
  control: per(16, 20),
};

export const height = {
  control: { small: per(28, 40), medium: per(34, 46), large: per(40, 52) },
  row: per(32, 44),
  cell: per(36, 44),
  listRow: per(44, 56),
  rowTall: 56,
  titleBar: 52,
  bar: 44,
  avatar: 40,
  dense: 36,
  navPill: 34,
  strip: 32,
  compact: 28,
  statusBar: 25,
  mini: 24,
  action: per(24, 44),
  keycap: 22,
  badge: 20,
  check: per(20, 22),
  swatch: 16,
  dot: 8,
  sliderThumb: per(24, 28),
  sliderRail: per(4, 6),
  multiline: 96,
  editor: 120,
  colorArea: 140,
  tile: 68,
  navTile: 76,
  themeTile: 82,
  tabBar: ios ? 62 : undefined,
};

export const space = {
  hair: 1,
  tight: 2,
  inset: 3,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 48,
  side: per(12, 16),
  block: per(4, 8),
  rowBlock: per(4, 12),
  chevron: per(8, 12),
  page: per(24, 16),
  pageTop: per(16, 24),
  button: { small: per(12, 16), medium: per(16, 16), large: per(24, 24) },
  hitSlop: { field: 10, stepper: 6 },
  // why: iOS 26 draws its own floating tab bar 62 pt tall, 21 pt from the edges, its selected capsule 4.125 pt wider than a tab on each side.
  tabBar: { side: ios ? 21 : 16, inset: ios ? 3 : 4, spread: ios ? 4.125 : 0, item: ios ? 4 : 6, drop: ios ? 1 : 0, sink: 13 },
};

export const opacity = { disabled: 0.5, hover: 0.9, press: 0.8 };

export const alpha = {
  hint: 0.05,
  hover: 0.06,
  faint: 0.08,
  light: 0.1,
  soft: 0.12,
  line: 0.14,
  tint: 0.16,
  medium: 0.2,
  quarter: 0.25,
  track: 0.28,
  third: 0.35,
  strong: 0.45,
  half: 0.5,
};

export const material = {
  groundMac: 0.72,
  groundWindows: 0.84,
  groundLinux: 0.88,
  groundLinuxBlurred: 0.74,
  groundClear: 0.8,
  tintDark: 0.58,
  tintLight: 0.16,
  washDark: 0.56,
  washLight: 0.34,
  panel: 0.76,
  toast: 0.58,
  dialog: 0.76,
  inApp: 0.82,
  menu: 0.68,
  menuLiquid: 0.3,
  popupFrost: 0.88,
  overlayClear: 0.92,
  frost: 0.62,
  frostWithoutBlur: 0.94,
  controlClear: 0.6,
  controlTint: 0.92,
  // why: Android's glass shader brightens toward white whatever the color scheme, where UIKit's darkens in dark mode.
  glassScrim: 0.55,
};

export const glass = {
  sheenMiddle: 0.02,
  outline: 0.03,
  fill: { clear: 0.24, regular: 0.42 },
  opaque: { clear: 0.62, regular: 0.82 },
  sheen: { clear: 0.08, regular: 0.12 },
  shadow: 0.36,
  barFill: 0.42,
  barTint: 0.48,
  flatEdge: 0.8,
  stops: { sheenMiddle: 42, tintedEnd: 55, fallbackMiddle: 52 },
};

export const blur = {
  frost: { radius: 14, saturate: 1.4 },
  liquidMac: { radius: 28, saturate: 1.7 },
  mac: { radius: 24, saturate: 1.4 },
  mobile: { radius: 24, saturate: 1.6 },
  menu: { radius: 32, saturate: 1.8 },
  tintedControl: { radius: 16, saturate: 1.5 },
  clearControl: { radius: 12, saturate: 1.4 },
  regularControl: { radius: 22, saturate: 1.6 },
  scrollEdgeSteps: [0.75, 1.5, 3, 6, 10, 16] as const,
};

export const lens = {
  regular: { blur: 3, bend: 14, edge: 14, saturate: 1.5 },
  clear: { blur: 1, bend: 16, edge: 14, saturate: 1.3 },
  panel: { blur: 14, bend: 22, edge: 22, saturate: 1.7 },
  dark: { regular: 0.2, clear: 0.1, panel: 0.66, inPage: 0.1, near: 0.46, far: 0.24, hairline: 0.05, top: 0.4, foot: 0.18, ring: 0.09, glow: 0.18 },
  light: { regular: 0.52, clear: 0.36, panel: 0.86, inPage: 0.05, near: 0.6, far: 0.3, hairline: 0.1, top: 1, foot: 0.8, ring: 0.12, glow: 0.9 },
};

export const liquid = { regularSpread: 8, clearSpread: 3, overBlur: 0.6, overNothing: 0.96, pressScale: 1.05, pressTime: 150 };

export const shadow = {
  control: soft(1, 3),
  tintedControl: soft(1, 6),
  glassControl: soft(2, 10),
  capsule: soft(2, 8),
  lightBar: soft(4, 16),
  tabBar: soft(6, 20),
};

export const motion = {
  fast: 150,
  normal: 250,
  slow: 400,
  control: { duration: 250, spring: "spring(380, 30)" as const },
  scrollbar: { enter: 150, exit: 300 },
  toastTimeout: 5000,
};

export const scrollEdge = {
  fullShare: 0.25,
  easeStops: 12,
  maskDepth: 0.9,
  shade: 0.35,
  desktopShade: 0.4,
  statusShade: 0.7,
  statusFull: 0.5,
  tabShade: 0.5,
  bareMin: 80,
  bareRatio: 2,
  statusBarFull: 0.8,
  phoneShadeLight: 0.5,
  scrolledAfter: 4,
};

export const layout = {
  tileMin: 260,
  columnMin: 440,
  laneMin: 340,
  fieldMin: 240,
  fieldMax: 360,
  noteMax: 560,
  factMin: 160,
  splitFrom: 860,
  listPane: 420,
  textMax: 720,
  wideContent: 640,
  wideWindow: 700,
  wideTouch: 900,
  wideStatusBar: 1000,
  tabBarRoom: ios ? 64 : 72,
  trafficLights: 32,
  sheetMaxHeight: "90%" as const,
  toastVisible: 3,
  dialogWidth: { small: 320, medium: 440, large: 560 },
  selectMinWidth: 220,
  numberWidth: per(88, 104),
  stepperWidth: per(80, 94),
  stepperAspect: 2.5,
  progressSweep: 64,
  switch: { width: per(40, 51), height: per(24, 31), thumb: per(20, 27), pad: 2 },
  tileWidth: 108,
  themeTileWidth: 128,
  panelMin: 80,
  labelColumn: 140,
  wheelWidth: per(56, 68),
  wheelMonth: per(112, 136),
  wheelYear: per(72, 88),
  wheelVisible: 5,
  segmentCrowd: 3,
};

export const sidebar = { rail: 52, row: 30, iconBox: 22, bubbleGap: 6, doubleTapMs: 300, edgeFullUnblurred: 0.75 };

export const windowButtons = { rest: 0.1, hover: 0.18, press: 0.26 };

export const settings = {
  sidebar: 214,
  window: { width: 780, height: 600, minWidth: 660, minHeight: 460 },
  card: { maxWidth: 860, maxHeight: 640 },
  closeTop: 10,
  fade: 48,
  selectWidth: per(184, 156),
  tokenColumns: per(2, 1),
  schemeTile: { width: 76, height: 60 },
  paneTile: { width: 112, height: 64 },
  phoneCardRoom: 58,
  fourAcross: 390,
};

export const pages = { signInWidth: 480 };

export const palette = {
  width: 560,
  height: 520,
  top: 72,
  search: 52,
  footer: 40,
  inset: space.sm,
  side: space.md,
  edge: space.sm + space.md,
};

export const showcase = {
  timeColumn: 44,
  levelColumn: 64,
  meterColumn: 80,
  meterUnitColumn: 116,
  clipColumn: 100,
  chart: 160,
  plot: 180,
  feedPost: 180,
  canvas: 240,
  lab: per(340, 260),
};
