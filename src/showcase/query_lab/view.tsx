import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Columns, Stack } from "../../ui/Columns";
import { PageIntro } from "../../ui/Text";
import { PageScroll, PageBody } from "../../ui/Layout";
import { StaleCard, PollingCard } from "./caching";
import { CancelCard } from "./cancel";
import { RetryCard } from "./retries";
import { DependentCard, InfiniteCard, PagedCard } from "./paging";
import { MutationCard, PrefetchCard } from "./mutation";
import { HttpCard } from "./http_card";
import { InspectorCard } from "./inspector";

export function QueryLabPage(): JSX.Element {
  return (
    <PageScroll testID="query-lab-scroll" top={0}>
      <PageBody>
        <PageIntro summary={t("query_lab.intro")} />
        <Columns>
          <Stack>
            <StaleCard />
            <PollingCard />
            <PagedCard />
            <InfiniteCard />
            <CancelCard />
          </Stack>
          <Stack>
            <RetryCard />
            <MutationCard />
            <DependentCard />
            <PrefetchCard />
            <HttpCard />
          </Stack>
        </Columns>
        <InspectorCard />
      </PageBody>
    </PageScroll>
  );
}
