import { Columns, Stack } from "../../ui/Columns";
import { PageBody, PageScroll } from "../../ui/Layout";
import { AppCard, CapabilitiesCard, ConfigCard, EventsCard, LogCard, TasksCard } from "./cards";
import { ActionsCard, ConnectivityCard, PathsCard, PlatformCard } from "./health";
import { CrashCard, TelemetryCard } from "./reports";

export function DiagnosticsPage() {
  return (
    <PageScroll top={0}>
      <PageBody>
        <ActionsCard />
        <Columns testID="diagnostics-columns">
          <Stack testID="diagnostics-left">
            <AppCard />
            <PathsCard />
            <ConfigCard />
            <CrashCard />
            <TelemetryCard />
            <TasksCard />
          </Stack>
          <Stack testID="diagnostics-right">
            <ConnectivityCard />
            <PlatformCard />
            <CapabilitiesCard />
            <EventsCard />
            <LogCard />
          </Stack>
        </Columns>
      </PageBody>
    </PageScroll>
  );
}
