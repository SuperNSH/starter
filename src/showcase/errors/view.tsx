import { View, signal } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Columns, Stack } from "../../ui/Columns";
import { Card, PageBody, PageScroll, Section } from "../../ui/Layout";
import { PageIntro } from "../../ui/Text";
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
        <PageIntro summary={t("errors.summary")} />
        <OfflineBanner offline={() => props.offline() === true} />
        <Columns testID="errors-columns">
          <Stack testID="errors-left">
            <Section title={t("errors.banner.title")}><Card><Banner log={props.log} /></Card></Section>
            <Section title={t("errors.toasts.title")}><Card><Toasts log={props.log} /></Card></Section>
            <Section title={t("errors.fields.title")}><Card><Inline log={props.log} /></Card></Section>
            <Section title={t("errors.boundary.title")}><Card><Boundary log={props.log} /></Card></Section>
            <Section title={t("errors.render.title")}><Card><RenderTrigger broken={() => props.broken() === true} onBreak={() => props.broken.set(true)} /></Card></Section>
            <Section title={t("errors.fs.title")}><Card><FsError log={props.log} /></Card></Section>
            <Section title={t("errors.retry.title")}><Card><Retry log={props.log} /></Card></Section>
          </Stack>
          <Stack testID="errors-right">
            <Section title={t("errors.timeout.title")}><Card><Timeout log={props.log} /></Card></Section>
            <Section title={t("errors.offline.title")}><Card><Offline offline={() => props.offline() === true} setOffline={(next) => props.offline.set(next)} log={props.log} /></Card></Section>
            <Section title={t("errors.crash.title")}><Card><CrashReports log={props.log} /></Card></Section>
            <Section title={t("errors.structured.title")}><Card><Structured log={props.log} /></Card></Section>
            <Section title={t("errors.log.title")}><Card><LogView log={props.log} /></Card></Section>
          </Stack>
        </Columns>
      </PageBody>
    </PageScroll>
  );
}

