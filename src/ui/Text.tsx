import { platform, split, Text, token, View } from "nsh";
import type { JSX, TextProps, TextStyle } from "nsh";
import { classes } from "./Style";

export interface TextControlProps extends TextProps {
  numberOfLines?: number;
}

const CHILDREN = ["children", "numberOfLines"] as const;

function lines(count: number | undefined): TextStyle {
  return count === undefined ? {} : { numberOfLines: count };
}

export function Title(props: TextControlProps): JSX.Element {
  const [own, rest] = split(props, CHILDREN);
  return (
    <Text {...rest} style={[lines(own.numberOfLines), rest.style]} class={classes("text-xl font-semibold text-foreground", rest.class)}>
      {own.children}
    </Text>
  );
}

export function SectionTitle(props: TextControlProps): JSX.Element {
  const [own, rest] = split(props, CHILDREN);
  return (
    <Text {...rest} style={[lines(own.numberOfLines), rest.style]} class={classes("text-base font-semibold text-foreground", rest.class)}>
      {own.children}
    </Text>
  );
}

export function Body(props: TextControlProps): JSX.Element {
  const [own, rest] = split(props, CHILDREN);
  return (
    <Text {...rest} style={[lines(own.numberOfLines), rest.style]} class={classes("text-sm text-foreground", rest.class)}>
      {own.children}
    </Text>
  );
}

export function Muted(props: TextControlProps): JSX.Element {
  const [own, rest] = split(props, CHILDREN);
  return (
    <Text {...rest} style={[lines(own.numberOfLines), rest.style]} class={classes("text-sm text-muted-foreground", rest.class)}>
      {own.children}
    </Text>
  );
}

export function Label(props: TextControlProps): JSX.Element {
  const [own, rest] = split(props, CHILDREN);
  return (
    <Text {...rest} style={[lines(own.numberOfLines), rest.style]} class={classes("text-xs font-medium text-foreground", rest.class)}>
      {own.children}
    </Text>
  );
}

export function Code(props: TextControlProps): JSX.Element {
  const [own, rest] = split(props, CHILDREN);
  return (
    <Text {...rest} style={[lines(own.numberOfLines), rest.style]} class={classes("rounded-(--radius) bg-muted px-1 font-mono text-xs text-foreground", rest.class)}>
      {own.children}
    </Text>
  );
}

export function monoFamily(): string {
  const family = token("font-mono");
  return family.length > 0 ? family : "monospace";
}

export function pageHeadingShown(): boolean {
  return platform.desktop || (platform.os !== "ios" && platform.os !== "android");
}

const HEADING_OWN = ["children", "style", "class"] as const;

export function PageHeading(props: TextControlProps): JSX.Element {
  const [own, rest] = split(props, HEADING_OWN);
  return (
    <If when={pageHeadingShown()}>
      <Title {...rest} style={own.style} class={own.class}>
        {own.children}
      </Title>
    </If>
  );
}

export interface PageIntroProps {
  heading: JSX.Element;
  summary: JSX.Element;
  class?: string;
}

export function PageIntro(props: PageIntroProps): JSX.Element {
  return (
    <View class={classes("gap-1", props.class)}>
      <PageHeading>{props.heading}</PageHeading>
      <Muted>{props.summary}</Muted>
    </View>
  );
}
