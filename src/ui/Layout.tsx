import { context, List, platform, safeArea, Scroll, Text, View, windowSize } from "nsh";
import type { Accessor, JSX, ListProps, ScrollProps, ScrollRef, ViewProps } from "nsh";
import { split } from "nsh";
import { SectionTitle } from "./Text";
import { classes } from "./Style";
import * as design from "./Design";

export function Card(props: ViewProps): JSX.Element {
  const [own, rest] = split(props, CHILDREN);
  return (
    <View
      {...rest}
      class={classes("w-full flex-col gap-3 rounded-(--radius-card) border border-border bg-card p-4 text-card-foreground", rest.class)}
    >
      {own.children}
    </View>
  );
}

export interface SectionProps extends ViewProps {
  title: JSX.Element;
}

const SECTION_OWN = ["title", "children"] as const;

export function Section(props: SectionProps): JSX.Element {
  const [own, rest] = split(props, SECTION_OWN);
  return (
    <View {...rest} class={classes("flex-col gap-3", rest.class)}>
      <SectionTitle role="header">{own.title}</SectionTitle>
      {own.children}
    </View>
  );
}

const CHILDREN = ["children"] as const;

export function rowHeight(detailed: boolean): number {
  return design.sized(detailed ? design.height.listRow : design.height.cell);
}

export type BadgeTone = "neutral" | "primary" | "success" | "warning" | "info" | "danger";

const BADGE_TONES: Record<BadgeTone, string> = {
  neutral: "bg-accent text-foreground",
  primary: "bg-primary text-primary-foreground",
  success: "bg-success text-success-foreground",
  warning: "bg-warning text-warning-foreground",
  info: "bg-info text-info-foreground",
  danger: "bg-destructive text-destructive-foreground",
};

export interface BadgeProps extends ViewProps {
  tone?: BadgeTone;
}

const BADGE_OWN = ["tone", "children"] as const;

export function Badge(props: BadgeProps): JSX.Element {
  const [own, rest] = split(props, BADGE_OWN);
  return (
    <View
      {...rest}
      style={[{ minHeight: design.height.badge }, rest.style]}
      class={classes("self-start items-center justify-center px-2 py-0 rounded-(--radius-chip)", BADGE_TONES[own.tone ?? "neutral"], rest.class)}
    >
      <Text class="text-xs font-medium">{own.children}</Text>
    </View>
  );
}

export function Skeleton(props: ViewProps): JSX.Element {
  const [own, rest] = split(props, CHILDREN);
  return (
    <View {...rest} class={classes("h-4 w-full rounded-(--radius-chip) bg-muted", rest.class)}>
      {own.children}
    </View>
  );
}

export function Stage(props: ViewProps): JSX.Element {
  const [own, rest] = split(props, CHILDREN);
  return (
    <View {...rest} class={classes("overflow-hidden rounded-(--radius-card-inner) border border-border bg-background", rest.class)}>
      {own.children}
    </View>
  );
}

export interface SkeletonOfProps extends ViewProps {
  height: number;
}

const SKELETON_OWN = ["height", "children"] as const;

export function SkeletonOf(props: SkeletonOfProps): JSX.Element {
  const [own, rest] = split(props, SKELETON_OWN);
  return (
    <View {...rest} style={[{ height: own.height }, rest.style]} class={classes("w-full rounded-(--radius-control) bg-muted", rest.class)}>
      {own.children}
    </View>
  );
}

export function Divider(props: ViewProps): JSX.Element {
  const [own, rest] = split(props, CHILDREN);
  return (
    <View {...rest} class={classes("h-px w-full bg-border", rest.class)}>
      {own.children}
    </View>
  );
}

export function PageBody(props: ViewProps): JSX.Element {
  const [own, rest] = split(props, CHILDREN);
  const side = design.sized(design.space.page);
  return (
    <View
      {...rest}
      style={[{ paddingTop: pageTop(), paddingBottom: pageBottom(design.space.xl), paddingLeft: side + safeArea().left, paddingRight: side + safeArea().right }, rest.style]}
      class={classes("w-full flex-col gap-6 text-foreground", rest.class)}
    >
      {own.children}
    </View>
  );
}

export function pageTop(): number {
  return design.sized(design.space.pageTop);
}

export function wideLayout(): boolean {
  return windowSize().width >= (platform.desktop ? design.layout.wideWindow : design.layout.wideTouch);
}

export const STATUS_BAR = design.height.statusBar;

export function tabBarRoom(): number {
  if (wideLayout()) return 0;
  return design.layout.tabBarRoom;
}

const NO_ROOM: Accessor<number> = () => 0;

export const PageTopRoom = context<Accessor<number>>(NO_ROOM);

export const PageScrolled = context<(away: boolean) => void>(() => {});

export interface PageScrollProps extends ScrollProps {
  top: number;
}

const PAGE_SCROLL_OWN = ["top", "children", "ref"] as const;

const FIRST_FRAME_LIMIT = 3000;

export const PageHold = context<(ms: number) => void>(() => {});

export function PageScroll(props: PageScrollProps): JSX.Element {
  const [own, rest] = split(props, PAGE_SCROLL_OWN);
  const room = PageTopRoom();
  const report = PageScrolled();
  let node: ScrollRef | undefined;
  let held = false;
  let timer = 0;
  let settles = 0;
  let shown = false;
  const release = (after: number) => {
    clearTimeout(timer);
    timer = setTimeout(() => (held = false), after);
  };
  const hold = (ms: number) => {
    held = true;
    settles = ms;
    release(shown ? ms : FIRST_FRAME_LIMIT);
  };
  return (
    <Scroll
      testID="page-scroll"
      {...rest}
      ref={(next: ScrollRef) => {
        node = next;
        if (typeof own.ref === "function") own.ref(next);
      }}
      onScroll={(e) => {
        if (held && !shown) release(settles);
        shown = true;
        if (held && e.offset.y > 0) node?.scrollTo({ y: 0, animated: false });
        report(e.offset.y > design.scrollEdge.scrolledAfter);
        rest.onScroll?.(e);
      }}
      onTouchStartCapture={(e) => {
        held = false;
        rest.onTouchStartCapture?.(e);
      }}
      onWheel={(e) => {
        held = false;
        rest.onWheel?.(e);
      }}
      class={classes("flex-1", rest.class)}
      contentInset={{ top: own.top }}
      scrollbarInset={{ top: room(), bottom: wideLayout() ? STATUS_BAR : 0 }}
      bounces={pageBounces()}
    >
      <View class="w-full flex-col" style={{ paddingTop: room() }}>
        <PageHold.Provider value={hold}>{own.children}</PageHold.Provider>
      </View>
    </Scroll>
  );
}

const PAGE_LIST_OWN = ["header", "footer", "children", "onScroll"] as const;

export function PageList<T>(props: ListProps<T>): JSX.Element {
  const [own, rest] = split(props, PAGE_LIST_OWN);
  const room = PageTopRoom();
  const report = PageScrolled();
  return (
    <List
      {...rest}
      onScroll={(e) => {
        report(e.offset.y > design.scrollEdge.scrolledAfter);
        own.onScroll?.(e);
      }}
      class={classes("flex-1", rest.class)}
      scrollbarInset={{ top: room(), bottom: wideLayout() ? STATUS_BAR : 0 }}
      header={<View style={{ paddingTop: room() + pageTop() }}>{own.header}</View>}
      footer={<View style={{ paddingBottom: pageBottom(design.space.xl) }}>{own.footer}</View>}
    >
      {own.children}
    </List>
  );
}

export function pageBottom(gap: number): number {
  return gap + bottomRoom();
}

const IOS_TAB_BAR_REACH = (design.height.tabBar ?? 0) + design.space.tabBar.side;

function bottomRoom(): number {
  if (platform.os === "ios") return wideLayout() ? STATUS_BAR : IOS_TAB_BAR_REACH;
  return (wideLayout() ? STATUS_BAR : tabBarRoom()) + safeArea().bottom;
}

function pageBounces(): boolean {
  return !platform.desktop;
}
