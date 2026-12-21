import { Text, View, computed, safeArea, token, type JSX } from "nsh";
import { t } from "nsh/i18n";
import { parent as routeParent } from "../app/routes";
import * as errors from "../store/errors";
import * as nav from "../store/nav";
import { Button } from "../ui/Button";
import { tabBarRoom } from "../ui/Layout";
import { desktop } from "./host";
import { HEIGHT as STATUS_HEIGHT } from "./StatusBar";
import { toastGround } from "../ui/Glass";

const GAP = 12;
const DOT = " · ";

function clearance(): number {
  const bar = desktop() ? STATUS_HEIGHT : routeParent(nav.current()) === null ? tabBarRoom() : 0;
  return bar + safeArea().bottom + GAP;
}

function detailLine(error: { code: string; detail?: string }, earlier: number): string {
  if (error.detail !== undefined && error.detail !== null) return `${error.code}${DOT}${error.detail}`;
  return earlier === 0 ? error.code : `${error.code}${DOT}${earlier} earlier`;
}

export function ErrorBanner(): JSX.Element {
  const last = computed(() => {
    const queue = errors.errors();
    return queue.length > 0 ? queue[queue.length - 1] : null;
  });
  const earlier = computed(() => errors.errors().length - 1);
  return (
    <View class="absolute left-0 right-0" style={{ bottom: clearance() }}>
      <If when={last()}>
        {(error) => (
          <View class="px-4">
            <View
              role="alert"
              class="w-full flex-row items-start gap-3 rounded-xl px-4 py-3 shadow-lg"
              style={{ ...toastGround(), borderWidth: 1, borderColor: token("destructive") }}
            >
              <View class="flex-1 gap-1">
                <Text class="text-sm" style={{ color: token("foreground") }}>
                  {error().message}
                </Text>
                <Text class="text-xs" style={{ color: token("muted-foreground") }}>
                  {detailLine(error(), earlier())}
                </Text>
              </View>
              <Button variant="secondary" size="small" name={t("shell.error.dismiss")} onPress={() => errors.dismissError(error().id)}>
                {t("shell.error.dismiss")}
              </Button>
            </View>
          </View>
        )}
      </If>
    </View>
  );
}
