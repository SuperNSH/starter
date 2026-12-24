import { split, Text, token, View } from "nsh";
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
    <Text {...rest} style={[lines(own.numberOfLines), rest.style]} class={classes("text-sm font-normal text-foreground", rest.class)}>
      {own.children}
    </Text>
  );
}

export function Muted(props: TextControlProps): JSX.Element {
  const [own, rest] = split(props, CHILDREN);
  return (
    <Text {...rest} style={[lines(own.numberOfLines), rest.style]} class={classes("text-sm font-normal text-muted-foreground", rest.class)}>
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
    <Text {...rest} style={[lines(own.numberOfLines), rest.style]} class={classes("rounded-(--radius-chip) bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground", rest.class)}>
      {own.children}
    </Text>
  );
}

export function monoFamily(): string {
  const family = token("font-mono");
  return family.length > 0 ? family : "monospace";
}

export interface PageIntroProps {
  summary: JSX.Element;
  class?: string;
}

export function PageIntro(props: PageIntroProps): JSX.Element {
  return (
    <View class={props.class}>
      <Muted>{props.summary}</Muted>
    </View>
  );
}
