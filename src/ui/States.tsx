import { View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "./Button";
import { Muted, RowLabel } from "./Text";

export interface EmptyStateProps {
  title: string;
  message?: string;
  action?: JSX.Element;
  testID?: string;
}

export function EmptyState(props: EmptyStateProps): JSX.Element {
  return (
    <View testID={props.testID} class="w-full flex-col items-center justify-center gap-3 p-8">
      <RowLabel class="text-center">{props.title}</RowLabel>
      <If when={props.message !== undefined && props.message.length > 0}>
        {() => <Muted class="text-center">{props.message ?? ""}</Muted>}
      </If>
      {props.action}
    </View>
  );
}

export interface ErrorStateProps {
  message: string;
  onRetry?: () => void;
  testID?: string;
  retryTestID?: string;
}

export function ErrorState(props: ErrorStateProps): JSX.Element {
  return (
    <View testID={props.testID} class="w-full flex-col items-center justify-center gap-3 p-8" accessibilityLiveRegion="polite">
      <Muted class="text-center">{props.message}</Muted>
      <If when={props.onRetry !== undefined}>
        {() => (
          <Button testID={props.retryTestID} variant="outline" onPress={() => props.onRetry?.()}>
            {t("ui.state.retry")}
          </Button>
        )}
      </If>
    </View>
  );
}
