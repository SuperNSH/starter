import { View } from "nsh";
import { t } from "nsh/i18n";
import * as nav from "../../store/nav";
import type { Post } from "../../services/fakeApi";
import { PageBody, PageScroll } from "../../ui/Layout";
import { ListRow } from "../../ui/Nav";
import { Muted, PageIntro, SectionTitle } from "../../ui/Text";
import { ErrorState, Skeletons } from "./parts";
import { itemsClient, useItems } from "./queries";

export function ItemsPage() {
  itemsClient.clear();
  const items = useItems();
  const open = (id: number) => {
    if (!nav.pushChild(`items/${id}`)) nav.push(`items/${id}`);
  };
  return (
    <View class="flex-1">
      <PageScroll top={0} testID="items-scroll">
        <PageBody>
          <PageIntro heading={t("items.title")} summary={t("items.summary")} />
          <ListBody items={items} open={open} />
        </PageBody>
      </PageScroll>
    </View>
  );
}

function ListBody(props: { items: ReturnType<typeof useItems>; open: (id: number) => void }) {
  return (
    <View class="flex-col gap-2">
      <If when={props.items.data === undefined && !props.items.isError}>
        <Skeletons count={4} />
      </If>
      <If when={props.items.data === undefined && props.items.isError}>
        <ErrorState error={props.items.error} onRetry={() => props.items.refetch()} />
      </If>
      <If when={props.items.data !== undefined && (props.items.data?.length ?? 0) === 0}>
        <View testID="items-empty" class="flex-col gap-1">
          <SectionTitle>{t("items.empty.title")}</SectionTitle>
          <Muted>{t("items.empty.hint")}</Muted>
        </View>
      </If>
      <Each of={props.items.data ?? []} key={(post: Post) => post.id}>
        {(post) => (
          <ListRow
            title={post().title}
            detail={`${post().author} · ${t("items.likes")} ${post().likes}`}
            testID={`items-row-${post().id}`}
            onPress={() => props.open(post().id)}
          />
        )}
      </Each>
    </View>
  );
}
