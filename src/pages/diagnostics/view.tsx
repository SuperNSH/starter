import { t } from "nsh/i18n";
import { PageBody, PageScroll } from "../../ui/Layout";
import { PageIntro } from "../../ui/Text";
import { AppCard, CapabilitiesCard, ConfigCard, EventsCard, LogCard, TasksCard } from "./cards";
import { ActionsCard, ConnectivityCard, PathsCard, PlatformCard } from "./health";
import { CrashCard, TelemetryCard } from "./reports";

export function DiagnosticsPage() {
  return (
    <PageScroll top={0}>
      <PageBody>
        <PageIntro heading={t("diagnostics.title")} summary={t("diagnostics.summary")} />
        <ActionsCard />
        <AppCard />
        <PathsCard />
        <ConfigCard />
        <CrashCard />
        <TelemetryCard />
        <ConnectivityCard />
        <PlatformCard />
        <CapabilitiesCard />
        <TasksCard />
        <EventsCard />
        <LogCard />
      </PageBody>
    </PageScroll>
  );
}
