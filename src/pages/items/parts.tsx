import { View } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../ui/Button";
import { SkeletonOf } from "../../ui/Layout";
import { SectionTitle, Muted } from "../../ui/Text";
import * as design from "../../ui/Design";
import { errorText } from "./queries";

export function Skeletons(props: { count: number }) {
  return (
    <View testID="items-loading" class="flex-col gap-2">
      {Array.from({ length: props.count }, () => (
        <SkeletonOf height={design.pages.itemsSkeleton} />
      ))}
    </View>
  );
}

export function ErrorState(props: { error: unknown; onRetry: () => void }) {
  return (
    <View class="flex-col items-start gap-2">
      <SectionTitle>{t("items.error.title")}</SectionTitle>
      <Muted>{errorText(props.error)}</Muted>
      <Button name={t("items.retry")} onPress={props.onRetry}>
        {t("items.retry")}
      </Button>
    </View>
  );
}
