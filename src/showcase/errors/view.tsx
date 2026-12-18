import { View, signal } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Card, PageBody, PageScroll } from "../../ui/Layout";
import { Muted, PageIntro, SectionTitle } from "../../ui/Text";
import { createLog } from "./record";
import { LogView } from "./log";
import { Banner, Inline, Toasts } from "./surfaces";
import { Boundary } from "./boundary";
import { Guarded, RenderTrigger } from "./render";
import { FsError } from "./fs";
import { Retry, Timeout } from "./async_ops";
import { Offline, OfflineBanner, Structured } from "./structured";
import { CrashReports } from "./crash";

export function ErrorsPage(): JSX.Element {
  const log = createLog();
  const offline = signal<boolean>(false);
  const broken = signal<boolean>(false);
  return (
    <View class="flex-1 bg-background">
      <Guarded log={log} broken={broken}>
        <Body log={log} offline={offline} broken={broken} />
      </Guarded>
    </View>
  );
}

function Body(props: { log: ReturnType<typeof createLog>; offline: ReturnType<typeof signal<boolean>>; broken: ReturnType<typeof signal<boolean>> }): JSX.Element {
  return (
    <PageScroll top={0}>
      <PageBody>
        <PageIntro heading={t("errors.title")} summary={t("errors.summary")} />
        <OfflineBanner offline={() => props.offline() === true} />
        <Section title="errors.banner.title" note="errors.banner.note"><Banner log={props.log} /></Section>
        <Section title="errors.toasts.title" note="errors.toasts.note"><Toasts log={props.log} /></Section>
        <Section title="errors.fields.title" note="errors.fields.note"><Inline log={props.log} /></Section>
        <Section title="errors.boundary.title" note="errors.boundary.note"><Boundary log={props.log} /></Section>
        <Section title="errors.render.title" note="errors.render.note"><RenderTrigger broken={() => props.broken() === true} onBreak={() => props.broken.set(true)} /></Section>
        <Section title="errors.fs.title" note="errors.fs.note"><FsError log={props.log} /></Section>
        <Section title="errors.retry.title" note="errors.retry.note"><Retry log={props.log} /></Section>
        <Section title="errors.timeout.title" note="errors.timeout.note"><Timeout log={props.log} /></Section>
        <Section title="errors.offline.title" note="errors.offline.note"><Offline offline={() => props.offline() === true} setOffline={(next) => props.offline.set(next)} log={props.log} /></Section>
        <Section title="errors.crash.title" note="errors.crash.note"><CrashReports log={props.log} /></Section>
        <Section title="errors.structured.title" note="errors.structured.note"><Structured log={props.log} /></Section>
        <Section title="errors.log.title" note="errors.log.note"><LogView log={props.log} /></Section>
      </PageBody>
    </PageScroll>
  );
}

function Section(props: { title: Parameters<typeof t>[0]; note: Parameters<typeof t>[0]; children: JSX.Element }): JSX.Element {
  return (
    <View class="gap-2">
      <View class="gap-0.5">
        <SectionTitle>{t(props.title)}</SectionTitle>
        <Muted>{t(props.note)}</Muted>
      </View>
      <Card>{props.children}</Card>
    </View>
  );
}
