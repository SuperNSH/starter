import { signal, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { keepPreviousData, useInfiniteQuery, useQuery } from "nsh-query";
import { Badge } from "../../ui/Layout";
import { ChoiceButton } from "../../ui/Button";
import { Muted } from "../../ui/Text";
import { LabAction, LabCard, Readout, StatusBadge } from "./parts";
import { labClient, labKey } from "./queries";
import { FEED_PAGES, PAGES, USERS, readFeedPage, readPage, readProjects } from "./api";

export function DependentCard(): JSX.Element {
  const user = signal(USERS[0].id);
  const projects = useQuery(
    () => ({
      queryKey: labKey("projects", String(user())),
      queryFn: () => readProjects(user()),
    }),
    labClient,
  );
  return (
    <LabCard testID="query_lab-dependent" title="query_lab.dependent.title" note="query_lab.dependent.note">
      <View class="flex-row gap-2">
        {USERS.map((candidate) => (
          <ChoiceButton name={candidate.name} selected={user() === candidate.id} onPress={() => user.set(candidate.id)}>
            {candidate.name}
          </ChoiceButton>
        ))}
      </View>
      <StatusBadge status={projects.data === undefined ? "loadingEmpty" : "success"} />
      <Readout testID="query_lab-projects" text={projects.data ? projects.data.join(", ") : t("query_lab.dependent.waiting")} />
    </LabCard>
  );
}

export function PagedCard(): JSX.Element {
  const page = signal(1);
  const rows = useQuery(
    () => ({
      queryKey: labKey("page", String(page())),
      queryFn: () => readPage(page()),
      placeholderData: keepPreviousData,
    }),
    labClient,
  );
  return (
    <LabCard testID="query_lab-paged" title="query_lab.paged.title" note="query_lab.paged.note">
      <Readout testID="query_lab-page-items" text={rows.data ? rows.data.join(", ") : t("query_lab.loading")} />
      {() =>
        rows.isPlaceholderData ? <Muted>{t("query_lab.paged.showing", { shown: page() - 1, next: page() })}</Muted> : null
      }
      <Muted>{t("query_lab.paged.page", { n: page(), of: PAGES })}</Muted>
      <View class="flex-row gap-2">
        <LabAction name="Previous lab page" label={t("query_lab.paged.previous")} disabled={page() <= 1} onPress={() => page.update((n) => n - 1)} />
        <LabAction name="Next lab page" label={t("query_lab.paged.next")} disabled={page() >= PAGES} onPress={() => page.update((n) => n + 1)} />
      </View>
    </LabCard>
  );
}

export function InfiniteCard(): JSX.Element {
  const feed = useInfiniteQuery(
    () => ({
      queryKey: labKey("feed"),
      initialPageParam: 0,
      queryFn: ({ pageParam }: { pageParam: number }) => readFeedPage(pageParam),
      getNextPageParam: (_last: string[], pages: string[][]) => (pages.length < FEED_PAGES ? pages.length : undefined),
    }),
    labClient,
  );
  const entries = () => (feed.data?.pages ?? []).flat();
  const counts = () =>
    t("query_lab.infinite.counts", { pages: feed.data?.pages.length ?? 0, entries: entries().length }) +
    (feed.hasNextPage ? "" : t("query_lab.infinite.end"));
  return (
    <LabCard testID="query_lab-infinite" title="query_lab.infinite.title" note="query_lab.infinite.note">
      <Muted>{counts()}</Muted>
      {() => (
        <View class="flex-row flex-wrap gap-2">
          {entries().map((entry) => (
            <Badge tone="neutral">{entry}</Badge>
          ))}
        </View>
      )}
      <LabAction
        name="Load more entries"
        label={t("query_lab.infinite.more")}
        disabled={!feed.hasNextPage}
        onPress={() => void feed.fetchNextPage()}
      />
    </LabCard>
  );
}
