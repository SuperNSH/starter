import { View } from "nsh";
import { t } from "nsh/i18n";
import { Badge, PageBody, PageScroll } from "../../ui/Layout";
import { Body, Muted, Title } from "../../ui/Text";
import { ErrorState } from "../../ui/States";
import { errorText, useItem } from "./queries";
import { Skeletons } from "./parts";

export function ItemsDetailPage(props: { id: number }) {
  const item = useItem(props.id);
  return (
    <PageScroll top={0} testID="items_detail-scroll">
      <PageBody>
        <If when={item.data === undefined && !item.isError}>
          <Skeletons count={3} />
        </If>
        <If when={item.data === undefined && item.isError}>
          <ErrorState message={errorText(item.error, t("items.error.item_title"))} onRetry={() => item.refetch()} />
        </If>
        <If when={item.data !== undefined}>
          <View testID="items_detail-body" class="flex-col gap-3">
            <Title>{item.data?.title ?? ""}</Title>
            <Muted>{`${t("items.by")} ${item.data?.author ?? ""}`}</Muted>
            <Body>{item.data?.body ?? ""}</Body>
            <View class="flex-row gap-2">
              <Badge>{`${t("items.likes")} ${item.data?.likes ?? 0}`}</Badge>
              <Badge>{`${t("items.comments")} ${item.data?.comments ?? 0}`}</Badge>
            </View>
          </View>
        </If>
      </PageBody>
    </PageScroll>
  );
}
