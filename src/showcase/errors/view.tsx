import { View, signal } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Card, PageBody, PageScroll, Section } from "../../ui/Layout";
import { Muted, PageIntro } from "../../ui/Text";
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
        <Section title={t("errors.banner.title")}><Muted>{t("errors.banner.note")}</Muted><Card><Banner log={props.log} /></Card></Section>
        <Section title={t("errors.toasts.title")}><Muted>{t("errors.toasts.note")}</Muted><Card><Toasts log={props.log} /></Card></Section>
        <Section title={t("errors.fields.title")}><Muted>{t("errors.fields.note")}</Muted><Card><Inline log={props.log} /></Card></Section>
        <Section title={t("errors.boundary.title")}><Muted>{t("errors.boundary.note")}</Muted><Card><Boundary log={props.log} /></Card></Section>
        <Section title={t("errors.render.title")}><Muted>{t("errors.render.note")}</Muted><Card><RenderTrigger broken={() => props.broken() === true} onBreak={() => props.broken.set(true)} /></Card></Section>
        <Section title={t("errors.fs.title")}><Muted>{t("errors.fs.note")}</Muted><Card><FsError log={props.log} /></Card></Section>
        <Section title={t("errors.retry.title")}><Muted>{t("errors.retry.note")}</Muted><Card><Retry log={props.log} /></Card></Section>
        <Section title={t("errors.timeout.title")}><Muted>{t("errors.timeout.note")}</Muted><Card><Timeout log={props.log} /></Card></Section>
        <Section title={t("errors.offline.title")}><Muted>{t("errors.offline.note")}</Muted><Card><Offline offline={() => props.offline() === true} setOffline={(next) => props.offline.set(next)} log={props.log} /></Card></Section>
        <Section title={t("errors.crash.title")}><Muted>{t("errors.crash.note")}</Muted><Card><CrashReports log={props.log} /></Card></Section>
        <Section title={t("errors.structured.title")}><Muted>{t("errors.structured.note")}</Muted><Card><Structured log={props.log} /></Card></Section>
        <Section title={t("errors.log.title")}><Muted>{t("errors.log.note")}</Muted><Card><LogView log={props.log} /></Card></Section>
      </PageBody>
    </PageScroll>
  );
}

