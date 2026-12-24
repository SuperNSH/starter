import { ErrorBoundary, Text, View, effect, token, untracked, type JSX } from "nsh";
import { t } from "nsh/i18n";
import { appError } from "../services/error";
import { Button } from "../ui/Button";
import * as errors from "../store/errors";
import * as design from "../ui/Design";

export function PageBoundary(props: { children: JSX.Element }): JSX.Element {
  return (
    <ErrorBoundary fallback={(error, reset) => <PageFailed error={error} reset={reset} />}>
      {props.children}
    </ErrorBoundary>
  );
}

function PageFailed(props: { error: unknown; reset: () => void }): JSX.Element {
  const why = props.error instanceof Error ? props.error.message : String(props.error);
  effect(() => untracked(() => errors.reportError(appError("internal", t("shell.boundary.title")).withDetail(why))));
  return (
    <View testID="page-failed" class="flex-1 items-center justify-center gap-3" style={{ padding: design.notice.failedPadding }}>
      <Text class="font-semibold" style={{ color: token("destructive") }}>
        {t("shell.boundary.title")}
      </Text>
      <Text class="text-sm" style={{ color: token("muted-foreground") }}>
        {why}
      </Text>
      <Button variant="outline" size="medium" onPress={props.reset}>
        {t("shell.boundary.retry")}
      </Button>
    </View>
  );
}
