import { View } from "nsh";
import type { Accessor, JSX } from "nsh";
import { t } from "nsh/i18n";
import { Section } from "../../ui/Layout";
import { Body, Code, Muted } from "../../ui/Text";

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

export function MotionSection(props: { title: string; subtitle: string; children: JSX.Element }) {
  return (
    <Section title={props.title}>
      <View class="flex-col gap-2">
        <View class="flex-col gap-1">
          <Muted>{props.subtitle}</Muted>
        </View>
        <View class="flex-col gap-3 rounded-(--radius) border border-border bg-card" style={{ padding: 14 }}>
          {props.children}
        </View>
      </View>
    </Section>
  );
}

export function ApiLine(props: { label: string; api: string }) {
  return (
    <View class="flex-col gap-1">
      <Muted>{props.label}</Muted>
      <Code>{props.api}</Code>
    </View>
  );
}

export function StatusLine(props: { testId: string; status: Accessor<Said> }) {
  return (
    <View testID={props.testId}>
      <Body>{props.status().text()}</Body>
    </View>
  );
}
