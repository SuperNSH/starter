import { context, List, platform, safeArea, Scroll, Text, View, windowSize } from "nsh";
import type { Accessor, JSX, ListProps, ScrollProps, ScrollRef, ViewProps } from "nsh";
import { split } from "nsh";
import { SectionTitle } from "./Text";
import { classes } from "./Style";
import { ScrollEdge } from "./ScrollEdge";

export function Card(props: ViewProps): JSX.Element {
  const [own, rest] = split(props, CHILDREN);
  return (
    <View
      {...rest}
      class={classes("w-full flex-col gap-3 rounded-lg border border-border bg-card p-4 text-card-foreground", rest.class)}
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
    <View {...rest} class={classes("flex-col gap-2", rest.class)}>
      <SectionTitle>{own.title}</SectionTitle>
      {own.children}
    </View>
  );
}

const CHILDREN = ["children"] as const;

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
    <View {...rest} class={classes("self-start px-2 py-0.5 rounded-full", BADGE_TONES[own.tone ?? "neutral"], rest.class)}>
      <Text class="text-xs font-medium">{own.children}</Text>
    </View>
  );
}

export function Skeleton(props: ViewProps): JSX.Element {
  const [own, rest] = split(props, CHILDREN);
  return (
    <View {...rest} class={classes("h-4 w-full rounded-(--radius) bg-accent", rest.class)}>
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
    <View {...rest} style={[{ height: own.height }, rest.style]} class={classes("w-full rounded-(--radius) bg-accent", rest.class)}>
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
  return (
    <View
      {...rest}
      style={[{ paddingTop: pageTop(), paddingBottom: pageBottom(24), paddingLeft: 16 + safeArea().left, paddingRight: 16 + safeArea().right }, rest.style]}
      class={classes("w-full flex-col gap-6 text-foreground", rest.class)}
    >
      {own.children}
    </View>
  );
}

export function pageTop(): number {
  return platform.desktop ? 16 : 24;
}

const WIDE_WINDOW = 700;
const WIDE_TOUCH = 900;

export function wideLayout(): boolean {
  return windowSize().width >= (platform.desktop ? WIDE_WINDOW : WIDE_TOUCH);
}

export function tabBarRoom(): number {
  if (wideLayout()) return 0;
  if (platform.os === "ios") return 64;
  return 72;
}

const NO_ROOM: Accessor<number> = () => 0;

export const PageTopRoom = context<Accessor<number>>(NO_ROOM);

const SCROLLED_AFTER = 4;

export const PageScrolled = context<(away: boolean) => void>(() => {});

export interface PageScrollProps extends ScrollProps {
  top: number;
}

const PAGE_SCROLL_OWN = ["top", "children", "ref"] as const;

const FOOT = 48;

function footed(scroller: JSX.Element): JSX.Element {
  if (!platform.desktop) return scroller;
  return (
    <View class="flex-1">
      {scroller}
      <ScrollEdge side="bottom" height={FOOT} shade={1} testID="page-edge-foot" />
    </View>
  );
}

export const PageHold = context<(ms: number) => void>(() => {});

export function PageScroll(props: PageScrollProps): JSX.Element {
  const [own, rest] = split(props, PAGE_SCROLL_OWN);
  const room = PageTopRoom();
  const report = PageScrolled();
  let node: ScrollRef | undefined;
  let held = false;
  const hold = (ms: number) => {
    held = true;
    setTimeout(() => (held = false), ms);
  };
  return footed(
    <Scroll
      testID="page-scroll"
      {...rest}
      ref={(next: ScrollRef) => {
        node = next;
        if (typeof own.ref === "function") own.ref(next);
      }}
      onScroll={(e) => {
        if (held && e.offset.y > 0) {
          held = !platform.desktop;
          node?.scrollTo({ y: 0, animated: false });
        }
        report(e.offset.y > SCROLLED_AFTER);
        rest.onScroll?.(e);
      }}
      onTouchStartCapture={(e) => {
        held = false;
        rest.onTouchStartCapture?.(e);
      }}
      class={classes("flex-1", rest.class)}
      contentInset={{ top: own.top }}
      scrollbarInset={{ top: room() }}
      bounces={pageBounces()}
    >
      <View class="w-full flex-col" style={{ paddingTop: room() }}>
        <PageHold.Provider value={hold}>{own.children}</PageHold.Provider>
      </View>
    </Scroll>,
  );
}

const PAGE_LIST_OWN = ["header", "footer", "children", "onScroll"] as const;

export function PageList<T>(props: ListProps<T>): JSX.Element {
  const [own, rest] = split(props, PAGE_LIST_OWN);
  const room = PageTopRoom();
  const report = PageScrolled();
  return footed(
    <List
      {...rest}
      onScroll={(e) => {
        report(e.offset.y > SCROLLED_AFTER);
        own.onScroll?.(e);
      }}
      class={classes("flex-1", rest.class)}
      scrollbarInset={{ top: room() }}
      header={<View style={{ paddingTop: room() + pageTop() }}>{own.header}</View>}
      footer={<View style={{ paddingBottom: pageBottom(24) }}>{own.footer}</View>}
    >
      {own.children}
    </List>,
  );
}

export function pageBottom(gap: number): number {
  return (platform.desktop ? Math.max(gap, FOOT) : gap) + bottomRoom();
}

function bottomRoom(): number {
  const room = tabBarRoom();
  if (platform.os === "ios") return room;
  return room + safeArea().bottom;
}

export function pageBounces(): boolean {
  return !platform.desktop;
}

