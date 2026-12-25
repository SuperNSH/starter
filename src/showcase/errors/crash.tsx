import { View, platform } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import * as crash from "../../store/crash";
import { Button } from "../../ui/Button";
import { Muted } from "../../ui/Text";
import type { Log } from "./record";

export function CrashReports(props: { log: Log }): JSX.Element {
  void crash.refresh();
  const web = platform.os === "web";
  const count = () => crash.crashes().reports.length;
  const summary = () => {
    if (web) return t("errors.crash.web");
    if (count() === 0) return t("errors.crash.none");
    return t("errors.crash.count", { n: String(count()) });
  };
  return (
    <View class="gap-3">
      <View class="flex-row flex-wrap items-center gap-3">
        <Button
          variant="outline"
          disabled={web}
          onPress={() => {
            crash.triggerTestPanic();
            void crash.refresh();
            props.log.record("panic", "Test panic on a background thread", "Crash report");
          }}
        >
          {t("errors.crash.trigger")}
        </Button>
        <Muted>{summary()}</Muted>
      </View>
    </View>
  );
}
