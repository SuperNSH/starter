import { ErrorBoundary, View, effect, untracked, type JSX } from "nsh";
import { t } from "nsh/i18n";
import { appError } from "../services/error";
import * as errors from "../store/errors";
import { ErrorState } from "../ui/States";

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
    <View class="flex-1 justify-center">
      <ErrorState testID="page-failed" message={t("shell.boundary.title")} onRetry={props.reset} />
    </View>
  );
}
