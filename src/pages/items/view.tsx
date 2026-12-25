import { View } from "nsh";
import { t } from "nsh/i18n";
import * as nav from "../../store/nav";
import type { Post } from "../../services/fakeApi";
import { ListDetail } from "../../ui/Columns";
import { GroupCard } from "../../ui/GroupCard";
import { PageBody, PageScroll } from "../../ui/Layout";
import { ListRow } from "../../ui/Nav";
import { EmptyState, ErrorState } from "../../ui/States";
import { Skeletons } from "./parts";
import { ItemsDetailPage } from "./detail";
import { errorText, itemsClient, useItems } from "./queries";
import { openedItem } from "./state";

export function ItemsPage() {
  itemsClient.clear();
  const items = useItems();
  const shown = () => openedItem() ?? items.data?.[0]?.id ?? null;
  return (
    <ListDetail
      testID="items-split"
      list={(wide) => (
        <PageScroll top={0} testID="items-scroll">
          <PageBody>
            <ListBody
              items={items}
              selected={() => (wide() ? shown() : null)}
              open={(id) => (wide() ? openedItem.set(id) : nav.push(`items/${id}`))}
            />
          </PageBody>
        </PageScroll>
      )}
      detail={() => (
        <Each of={shown() === null ? [] : [shown()!]} key={(id) => id}>
          {(id) => <ItemsDetailPage id={id()} />}
        </Each>
      )}
    />
  );
}

function ListBody(props: { items: ReturnType<typeof useItems>; selected: () => number | null; open: (id: number) => void }) {
  return (
    <View class="flex-col">
      <If when={props.items.data === undefined && !props.items.isError}>
        <Skeletons count={4} />
      </If>
      <If when={props.items.data === undefined && props.items.isError}>
        <ErrorState message={errorText(props.items.error, t("items.error.title"))} onRetry={() => props.items.refetch()} />
      </If>
      <If when={props.items.data !== undefined && (props.items.data?.length ?? 0) === 0}>
        <EmptyState testID="items-empty" title={t("items.empty.title")} message={t("items.empty.hint")} />
      </If>
      <If when={(props.items.data?.length ?? 0) > 0}>
        <GroupCard>
          <Each of={props.items.data ?? []} key={(post: Post) => post.id}>
            {(post, index) => (
              <ListRow
                first={index() === 0}
                selected={props.selected() === post().id}
                title={post().title}
                detail={`${post().author} · ${t("items.likes")} ${post().likes}`}
                testID={`items-row-${post().id}`}
                onPress={() => props.open(post().id)}
              />
            )}
          </Each>
        </GroupCard>
      </If>
    </View>
  );
}
