import { context, platform, safeArea, Scroll, Text, View } from "nsh";
import type { Accessor, Edges, JSX, ScrollProps, ViewProps } from "nsh";
import { split } from "nsh";
import { SectionTitle } from "./Text";
import { classes } from "./Style";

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
  neutral: "bg-muted text-muted-foreground",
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
    <View {...rest} class={classes("h-4 w-full rounded-(--radius) bg-muted", rest.class)}>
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
    <View {...rest} style={[{ height: own.height }, rest.style]} class={classes("w-full rounded-(--radius) bg-muted", rest.class)}>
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
      style={[{ paddingTop: pageTop(), paddingBottom: pageBottom(24) }, rest.style]}
      class={classes("w-full flex-col gap-6 p-4 text-foreground", rest.class)}
    >
      {own.children}
    </View>
  );
}

export function pageTop(): number {
  return platform.os === "ios" && !platform.desktop ? 0 : 16;
}

export function tabBarRoom(): number {
  if (platform.desktop) return 0;
  if (platform.os === "ios") return 64;
  if (platform.os === "android") return 72;
  return 0;
}

const NO_ROOM: Accessor<number> = () => 0;

export const PageTopRoom = context<Accessor<number>>(NO_ROOM);

export interface PageScrollProps extends ScrollProps {
  top: number;
}

const PAGE_SCROLL_OWN = ["top", "children"] as const;

export function PageScroll(props: PageScrollProps): JSX.Element {
  const [own, rest] = split(props, PAGE_SCROLL_OWN);
  const room = PageTopRoom();
  return (
    <Scroll
      {...rest}
      class={classes("flex-1", rest.class)}
      contentInset={{ top: own.top }}
      scrollbarInset={{ top: room() }}
      bounces={pageBounces()}
    >
      <View class="w-full flex-col" style={{ paddingTop: room() }}>
        {own.children}
      </View>
    </Scroll>
  );
}

export function pageBottom(gap: number): number {
  return gap + bottomRoom();
}

function bottomRoom(): number {
  const room = tabBarRoom();
  if (platform.os === "ios") return room;
  return room + safeArea().bottom;
}

export function pageBounces(): boolean {
  return !platform.desktop;
}

export function listInsets(): Edges {
  return { top: 0, right: 0, bottom: bottomRoom(), left: 0 };
}
