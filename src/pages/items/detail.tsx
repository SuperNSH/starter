import { View } from "nsh";
import { t } from "nsh/i18n";
import { Card, Divider, PageBody, PageScroll } from "../../ui/Layout";
import { Fact, Facts } from "../../ui/Columns";
import { Body, Muted, Title } from "../../ui/Text";
import { ErrorState } from "../../ui/States";
import * as design from "../../ui/Design";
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
            <Card>
              <Body style={{ maxWidth: design.layout.textMax }}>{item.data?.body ?? ""}</Body>
              <Divider />
              <Facts>
                <Fact testID="items_detail-likes" label={t("items.likes")} value={String(item.data?.likes ?? 0)} />
                <Fact testID="items_detail-comments" label={t("items.comments")} value={String(item.data?.comments ?? 0)} />
              </Facts>
            </Card>
          </View>
        </If>
      </PageBody>
    </PageScroll>
  );
}
