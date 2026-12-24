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

export function sized(size: Sized): number {
  return platform.desktop ? size.desktop : size.touch;
}

export function blurFilter(blur: Blur): string {
  return `blur(${blur.radius}px) saturate(${blur.saturate})`;
}

export const radius = {
  control: 8,
  controlInner: 4,
  chip: 4,
  card: 14,
  cardInner: 6,
  overlay: 14,
  overlayInner: 10,
  pane: 10,
  pill: 999,
  sliderRail: 3,
  underline: 1,
  brandMark: 11,
  tileStep: 2,
  glassBarStep: 2,
};

export const border = { hairline: 1, strong: 2 };

export const focus = { width: 2, offset: 2, inset: -2, flush: 0 };

export const weight = { regular: 400, medium: 500, semibold: 600 } as const;

export const font = {
  button: { small: per(13, 15), medium: per(14, 16), large: per(15, 17) },
  glassButton: per(13, 16),
  field: per(14, 16),
  selectSearch: 14,
  selectGroup: per(12, 13),
  segment: per(13, 15),
  tab: per(14, 16),
  groupSegment: per(13, 15),
  tabBarLabel: 11,
  tabBarLine: 13,
  controlRow: per(14, 17),
  commandSearch: 14,
  commandGroup: 12,
  palette: { label: 13, small: 11 },
  code: 13,
  tileSummaryLine: 17,
  pill: per(14, 17),
  wheel: per(16, 22),
  calendarDay: per(14, 20),
  calendarTitle: per(16, 17),
  calendarWeekday: per(11, 13),
};

export const icon = {
  control: per(16, 20),
  glassButton: per(14, 18),
  search: per(15, 18),
  fieldClear: 14,
  selectChevrons: per(14, 16),
  selectCheck: 16,
  menuCheck: 14,
  splitChevron: per(16, 20),
  themedTab: 22,
  navPill: 14,
  chevron: 16,
  rowChevron: 15,
  disclosure: 14,
  tree: 14,
  pagination: 14,
  carousel: 14,
  sheetClose: 16,
  toastClose: 14,
  checkMark: per(14, 16),
  stepper: per(14, 18),
  calendarChevron: per(18, 22),
  tileBadge: 17,
  tileAction: 12,
  brandMark: 22,
};

export const height = {
  button: { small: per(28, 40), medium: per(34, 46), large: per(40, 52) },
  touchTarget: 44,
  glassControl: per(32, 44),
  glassBarRim: 4,
  field: per(34, 46),
  trigger: per(34, 46),
  multilineField: 96,
  fieldClear: 24,
  segmentTrack: per(34, 46),
  underline: 2,
  toggle: per(26, 38),
  groupSegment: per(26, 38),
  controlRow: per(32, 44),
  navPill: 34,
  navPillHalf: 28,
  navPillRule: 14,
  navRow: per(36, 44),
  listRow: per(44, 56),
  navTile: 76,
  tileBadge: 36,
  groupRow: 44,
  groupRowDetailed: 52,
  keycap: 22,
  commandSearch: 36,
  commandRule: 1,
  tableRow: 36,
  richEditor: 120,
  colorArea: 140,
  colorHue: 16,
  colorHueTrack: 10,
  colorSwatch: 28,
  swatchChip: 16,
  stepper: per(28, 32),
  sliderTrack: per(28, 36),
  sliderRail: per(4, 6),
  sliderThumb: per(24, 28),
  checkbox: per(20, 22),
  radioRing: 18,
  radioDot: 8,
  sheetClose: 28,
  calendarCell: per(36, 44),
  wheelRow: per(32, 40),
  carouselArrow: per(40, 44),
  carouselDotTarget: 24,
  carouselDot: 8,
  tile: 68,
  themeTile: 82,
  themeTileAction: per(22, 44),
  statusBar: 25,
  phoneHeader: 44,
  firstRunHeader: 52,
  brandMark: 44,
};

export const space = {
  hitSlop: { fieldClear: 10, sheetClose: 8, groupSegment: 4, stepper: 6 },
  button: { small: per(12, 16), medium: per(16, 20), large: per(20, 24), gap: per(6, 8) },
  glassButton: { side: per(14, 20), gap: 6 },
  glassBar: { side: 4, gap: 2 },
  field: { side: 12, block: per(6, 10), searchEnd: 6, searchGap: 8 },
  form: { block: per(6, 8) },
  number: { gap: 12 },
  selectRow: { side: 12, block: per(6, 12), gap: 8 },
  trigger: { gap: 8 },
  popup: { menuInset: 4, select: 6, combobox: 4, menu: 4, popover: 6, pill: 8, margin: 8 },
  segmented: { inset: 3, gap: 2, segment: per(14, 18), tab: per(16, 22), crowded: 8 },
  toggleBar: { glass: 3, solid: 4 },
  group: { inset: 3, gap: 2, side: per(12, 16), ruleInsetAcross: 8, ruleInsetAlong: 6 },
  split: { side: per(16, 20), chevron: per(9, 13), ruleInset: 8 },
  navPill: { inset: 3, gap: 2 },
  tabBar: { side: 16, item: 6, itemGap: 2, iosSink: 12, iosMin: 8, lift: 8 },
  sheet: { padding: 24, closeRoom: 48, closeTop: 22, closeEnd: 12, safeArea: 16 },
  toast: { lift: 8 },
  tile: { side: 4, block: 2, well: 2, outset: 8 },
  keycap: { side: 6 },
  command: { bar: 4, search: 8, list: 4, listGap: 2, group: 8, rule: 4 },
  collapse: { trigger: 8 },
  tree: { list: 4, gap: 1, indent: 16 },
  calendar: { gap: 4, title: 8 },
  pill: { panel: 12, side: per(12, 14) },
  statusBar: { side: 12 },
  page: { side: per(20, 16), top: per(16, 24), bottom: 24 },
  firstRun: { side: 16, body: 24 },
  home: { grid: 12, hero: 2 },
  header: { lead: per(12, 16), trail: 12 },
};

export const opacity = {
  disabled: 0.5,
  disabledDanger: 1,
  stepperDisabled: 0.4,
  pillDisabled: 0.4,
  press: 0.8,
  triggerPressStill: 0.8,
  triggerPress: 0.9,
  buttonHover: 0.9,
  secondaryHover: 0.82,
  glassHover: 0.92,
  glassPressed: 0.84,
  solidPressed: 0.85,
  rowPress: 0.8,
  tileHover: 0.92,
  tilePress: 0.85,
  tileDisabled: 0.45,
  themeTileHover: 0.94,
  themeTilePress: 0.86,
  navTilePress: 0.85,
  pillPress: 0.7,
  calendarPress: 0.6,
};

export const alpha = {
  glassHighlight: 0.16,
  glassSelectedTint: 0.1,
  sheenTop: 0.08,
  sheenMiddle: 0.02,
  tintedSheen: 0.14,
  tintedEdge: 0.16,
  tintedShadow: 0.35,
  fallbackFill: { clear: 0.24, regular: 0.42 },
  fallbackOpaque: { clear: 0.62, regular: 0.82 },
  fallbackSheen: { clear: 0.08, regular: 0.12 },
  fallbackSheenMiddle: 0.03,
  fallbackSheenFoot: 0.14,
  fallbackEdge: 0.14,
  fallbackShadow: 0.36,
  flatFill: 0.14,
  flatEdge: 0.8,
  nativeTintEdge: 0.14,
  nativeEdge: 0.1,
  toolbarHover: 0.07,
  solidControlDark: 0.045,
  controlShadow: 0.05,
  selectedPill: 0.16,
  barPress: 0.12,
  outlineFillDark: 0.28,
  outlineHoverDark: 0.48,
  ghostHoverDark: 0.55,
  dangerDisabled: 0.14,
  glassOutline: 0.03,
  glassSecondary: 0.1,
  glassGhostHover: 0.08,
  glassOutlineHover: 0.09,
  choiceSelected: 0.16,
  capsuleFill: 0.16,
  capsuleEdge: 0.1,
  capsuleShadow: 0.5,
  pillIndicator: 0.16,
  outlineIndicator: 0.08,
  indicatorShadow: 0.1,
  groupRule: 0.12,
  groupHover: 0.06,
  groupPress: 0.12,
  splitRule: 0.25,
  splitHover: 0.08,
  splitPress: 0.16,
  fieldClearHover: 0.08,
  selectChevrons: 0.55,
  navHover: 0.08,
  navPress: 0.14,
  navDisabled: 0.4,
  lightBarShadow: 0.08,
  barFill: 0.42,
  barTint: 0.48,
  barEdge: 0.16,
  barShadow: 0.45,
  tabSelected: 0.16,
  tileEdge: 0.35,
  themeTileEdge: 0.4,
  themeActionHover: 0.12,
  themeActionPress: 0.2,
  navTileHover: 0.04,
  navTileHoverEdge: 0.45,
  badgeFill: 0.12,
  badgeEdge: 0.24,
  switchOff: 0.28,
  checkboxEdge: 0.5,
  sliderRail: 0.25,
  sliderShadow: 0.25,
  keycapEdge: 0.14,
  keycapMuted: 0.04,
  keycapFill: 0.08,
  rowHover: 0.04,
  rowPress: 0.08,
  scrollbarThumb: 0.5,
  stepperPress: 0.1,
  stepperRule: 0.18,
  stepperOff: 0.28,
  carouselDot: 0.2,
  calendarHover: 0.08,
  wheelDim: 0.45,
  wheelBand: 0.16,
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
  menu: 0.46,
  menuLiquid: 0.3,
  popupFrost: 0.88,
  overlayClear: 0.92,
  frost: 0.62,
  frostWithoutBlur: 0.94,
  controlClear: 0.6,
  controlTint: 0.92,
  // why: Android's glass shader brightens toward white whatever the color scheme, where UIKit's darkens in dark mode.
  glassScrim: 0.55,
  paneInset: 8,
};

export const blur = {
  frost: { radius: 14, saturate: 1.4 },
  classic: { radius: 14, saturate: 1.4 },
  liquidMac: { radius: 28, saturate: 1.7 },
  mac: { radius: 24, saturate: 1.4 },
  mobile: { radius: 24, saturate: 1.6 },
  menu: { radius: 32, saturate: 1.8 },
  tintedControl: { radius: 16, saturate: 1.5 },
  clearControl: { radius: 12, saturate: 1.4 },
  regularControl: { radius: 22, saturate: 1.6 },
  tabBar: { radius: 12, saturate: 1.4 },
  scrollEdgeSteps: [0.75, 1.5, 3, 6, 10, 16] as const,
};

export const liquid = { regularSpread: 8, clearSpread: 3, overBlur: 0.6, overNothing: 0.96, pressScale: 1.05, pressTime: 150 };

export const shadow = {
  control: soft(1, 2),
  tintedControl: soft(1, 6),
  glassControl: soft(2, 10),
  capsule: soft(2, 8),
  indicator: soft(1, 3),
  lightBar: soft(4, 16),
  tabBar: soft(6, 20),
  sliderThumb: soft(1, 4),
};

export const gradient = {
  sheenMiddle: 42,
  tintedSheenEnd: 55,
  fallbackSheenMiddle: 52,
};

export const motion = {
  control: { duration: 240, spring: "spring(380, 30)" as const },
  scrollbar: { enter: 150, exit: 300 },
  toastTimeout: 5000,
};

export const scrollEdge = {
  fullShare: 0.25,
  easeStops: 12,
  beyondBar: 1.65,
  maskDepth: 0.9,
  shade: 0.35,
  desktopShade: 0.4,
  desktopFull: 0,
  statusShade: 0.7,
  statusFull: 0.5,
  statusTail: 8,
  tabShade: 0.5,
  tabMin: 32,
  bareMin: 80,
  bareRatio: 2,
  statusBarFull: 0.8,
  pastHeader: 16,
  phoneShadeDark: 0.35,
  phoneShadeLight: 0.5,
  scrolledAfter: 4,
};

export const layout = {
  contentMax: 1040,
  wideWindow: 700,
  wideTouch: 900,
  wideStatusBar: 1000,
  homeColumns: { three: 1100, two: 640 },
  tabBarRoom: { ios: 64, other: 72 },
  sheetWidth: 320,
  windowButtons: 52,
  sheetMaxHeight: "90%" as const,
  trafficLights: 32,
  toastVisible: 3,
  exitPromptWidth: 280,
  selectMinWidth: 220,
  calendarPopup: 320,
  numberWidth: per(88, 104),
  stepperWidth: per(80, 94),
  stepperAspect: 2.5,
  progressSweep: 64,
  switch: { width: per(40, 51), height: per(24, 31), thumb: per(20, 27), pad: 2 },
  tileWidth: 108,
  themeTileWidth: 128,
  themeTileActionWidth: per(24, 44),
  panelMin: 80,
  wheelWidth: per(56, 68),
  wheelVisible: 5,
  wheelLead: 2,
  segmentCrowd: 3,
};

export const sidebar = {
  rail: 52, footer: 44, easeIn: 24, iconBox: 22, resizeHandle: 5, doubleTapMs: 300,
  edgeFull: 0, edgeFullUnblurred: 0.75, selected: 0.08, hover: 0.04, railHover: 0.8,
  row: { height: 30, gap: 2, bubbleGap: 6, padding: 8, capsule: 15 },
  selectedBlur: { radius: 24, saturate: 1.6 },
  icon: { row: 15, rail: 17, bubble: 16 },
  font: { row: 13, section: 11 },
  section: { first: 2, top: 16 },
  bar: { side: 8, gap: 4 },
};

export const windowButtons = {
  windowsHeight: 32, side: 24, gap: 8, icon: 12, rest: 0.1, hover: 0.18, press: 0.26,
};

export const account = { avatar: 26, icon: 16 };
export const notice = { gap: 12, side: 16, failedPadding: 24 };

export const settings = {
  sidebar: 214, sidebarEnd: 12, titleBar: 52, navHover: 0.05, navIcon: 20, updatesIcon: 32, newIcon: 13,
  row: { height: 32, padding: 8 },
  font: { nav: 13, caption: 11 },
  window: { width: 780, height: 600, minWidth: 660, minHeight: 460 },
  card: { maxWidth: 860, maxHeight: 640 },
  close: { top: 10, right: 12 },
  pageWidth: { main: 600, themes: 760, theme: 640 },
  selectWidth: per(184, 156), tokenColumns: per(2, 1),
  schemeTile: { width: 76, height: 60 }, paneTile: { width: 112, height: 64 },
  styleGap: 4, phoneCardRoom: 58, fourAcross: 390,
};

export const pages = { signInWidth: 480, diagnosticsLabel: 120, itemsSkeleton: 56 };

export const palette = {
  width: 520,
  height: 396,
  top: 72,
  side: 16,
  searchBar: { side: 12, block: 8 },
  search: { height: 28, side: 4 },
  list: { height: 312, padding: 4, gap: 1 },
  group: { side: 12, top: 8, bottom: 4 },
  rule: { block: 4, side: 8 },
  row: { height: per(32, 44), gap: 8, padding: 4, icon: 15 },
  chip: { side: 6, block: 2 },
  footer: { height: 32, side: 16 },
};

export const demo = {
  icon: { trend: 12, inline: 14, row: 16 }, calendarArrow: 32, swatch: 18, wide: 640,
  radius: { tool: 6, artwork: 8 }, text: { caption: 13, body: 14, row: 15 },
  press: { hover: 0.85, active: 0.7 }, cardPress: { hover: 0.92, active: 0.85 },
  areaFill: { soft: 0.12, base: 0.15, strong: 0.18 }, mutedPane: 0.35,
  chart: { bar: 160, spark: 36, canvas: 150 }, feedSkeleton: 88,
  stage: { canvas: 240, shader: 170, lab: per(340, 260), viewer: per(340, 280) },
  list: { side: 16, bottom: 12 }, overlayInset: 12,
  motionRow: { height: 56, side: 14, gap: 10 }, player: { time: 44, slider: 80 },
};

export const showcase = {
  pageMax: 780,
  controlColumn: 140,
  frameHeight: 120,
  chartHeight: 180,
  tallSlider: 160,
  icon: { small: 14, regular: 16, large: 20 },
  avatar: { small: 32, large: 40 },
  spinner: { small: 16, medium: 24, large: 32 },
  tintFill: 0.15,
};
