import { View } from "nsh";
import { t } from "nsh/i18n";
import * as nav from "../../store/nav";
import type { Post } from "../../services/fakeApi";
import { GroupCard } from "../../ui/GroupCard";
import { PageBody, PageScroll } from "../../ui/Layout";
import { ListRow } from "../../ui/Nav";
import { EmptyState, ErrorState } from "../../ui/States";
import { Skeletons } from "./parts";
import { errorText, itemsClient, useItems } from "./queries";

export function ItemsPage() {
  itemsClient.clear();
  const items = useItems();
  const open = (id: number) => nav.push(`items/${id}`);
  return (
    <View class="flex-1">
      <PageScroll top={0} testID="items-scroll">
        <PageBody>
          <ListBody items={items} open={open} />
        </PageBody>
      </PageScroll>
    </View>
  );
}

function ListBody(props: { items: ReturnType<typeof useItems>; open: (id: number) => void }) {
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
