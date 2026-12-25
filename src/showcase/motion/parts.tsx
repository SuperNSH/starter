import { View } from "nsh";
import type { Accessor, JSX } from "nsh";
import { t } from "nsh/i18n";
import { Card, Section } from "../../ui/Layout";
import { Body, Caption, Code } from "../../ui/Text";

export interface Said {
  text: () => string;
}

export function said(text: () => string): Said {
  return { text };
}

export function instant(to: number): Said {
  return said(() => t("motion.status.instant", { to }));
}

export function roundAway(x: number): number {
  return Math.sign(x) * Math.round(Math.abs(x));
}

export function Row(props: { children?: JSX.Element }) {
  return <View class="flex-row flex-wrap items-center gap-3">{props.children}</View>;
}

export function MotionSection(props: { title: string; children: JSX.Element }) {
  return (
    <Section title={props.title}>
      <Card>{props.children}</Card>
    </Section>
  );
}

export function ApiLine(props: { label: string; api: string }) {
  return (
    <Row>
      <Caption>{props.label}</Caption>
      <Code>{props.api}</Code>
    </Row>
  );
}

export function StatusLine(props: { testId: string; status: Accessor<Said> }) {
  return (
    <View testID={props.testId} class="shrink">
      <Body>{props.status().text()}</Body>
    </View>
  );
}
