import { Text } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Body, PageIntro } from "../../ui/Text";
import { PageScroll, PageBody } from "../../ui/Layout";
import { View } from "nsh";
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
        <PageIntro summary={<Body>{t("query_lab.intro")}</Body>} />
        <StaleCard />
        <RetryCard />
        <PollingCard />
        <DependentCard />
        <PagedCard />
        <InfiniteCard />
        <MutationCard />
        <PrefetchCard />
        <CancelCard />
        <HttpCard />
        <InspectorCard />
      </PageBody>
    </PageScroll>
  );
}
