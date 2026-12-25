import { signal, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { keepPreviousData, useInfiniteQuery, useQuery } from "nsh-query";
import { Badge } from "../../ui/Layout";
import { PaginationOf } from "../../ui/Pagination";
import { Segmented } from "../../ui/Segmented";
import { Muted } from "../../ui/Text";
import { LabAction, LabCard, LabRow, Readout, StatusBadge } from "./parts";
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
    <LabCard testID="query_lab-dependent" title="query_lab.dependent.title">
      <LabRow>
        <Segmented
          testID="query_lab-user"
          accessibilityLabel={t("query_lab.dependent.title")}
          options={USERS.map(({ id, name }) => ({ value: String(id), label: name }))}
          selected={() => String(user())}
          onSelect={(id) => user.set(Number(id))}
        />
        <View>
          <StatusBadge status={projects.data === undefined ? "loadingEmpty" : "success"} />
        </View>
        <Readout testID="query_lab-projects" text={projects.data ? projects.data.join(", ") : t("query_lab.dependent.waiting")} />
      </LabRow>
    </LabCard>
  );
}

export function PagedCard(): JSX.Element {
  const page = signal(1);
  const rows = useQuery(
    () => ({
      queryKey: labKey("page", String(page())),
      queryFn: async () => {
        const asked = page();
        return { page: asked, items: await readPage(asked) };
      },
      placeholderData: keepPreviousData,
    }),
    labClient,
  );
  return (
    <LabCard testID="query_lab-paged" title="query_lab.paged.title">
      <Readout testID="query_lab-page-items" text={rows.data ? rows.data.items.join(", ") : t("query_lab.loading")} />
      {() =>
        rows.data && rows.isPlaceholderData ? <Muted>{t("query_lab.paged.showing", { shown: rows.data.page, next: page() })}</Muted> : null
      }
      <LabRow>
        <View>
          <PaginationOf testID="query_lab-pager" page={page} totalPages={PAGES} onSelect={(to) => page.set(to)} />
        </View>
        <Muted>{t("query_lab.paged.page", { n: page(), of: PAGES })}</Muted>
      </LabRow>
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
    <LabCard testID="query_lab-infinite" title="query_lab.infinite.title">
      {() => (
        <View class="flex-row flex-wrap gap-2">
          {entries().map((entry) => (
            <Badge tone="neutral">{entry}</Badge>
          ))}
        </View>
      )}
      <LabRow>
        <LabAction
          name="Load more entries"
          label={t("query_lab.infinite.more")}
          disabled={!feed.hasNextPage}
          onPress={() => void feed.fetchNextPage()}
        />
        <Muted>{counts()}</Muted>
      </LabRow>
    </LabCard>
  );
}
