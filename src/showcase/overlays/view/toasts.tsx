import { View, signal } from "nsh";
import type { JSX } from "nsh";
import { t, type TranslationKey } from "nsh/i18n";
import { Button } from "../../../ui/Button";
import { createToastFeed, ToastHost, type ToastSpec } from "../../../ui/Toast";
import { readSaid, sayWith } from "../said";
import { StatusLine } from "./common";

interface ToastKeys {
  title: TranslationKey;
  description?: TranslationKey;
  action?: TranslationKey;
}

function queueLine(titles: string[]): string {
  if (titles.length === 0) return t("overlays.toasts.queue_empty");
  return readSaid(sayWith("overlays.toasts.queue", titles.join(" → ")));
}

function spec(keys: ToastKeys, timeout: number | null): ToastSpec {
  const { title, description, action } = keys;
  return {
    get message() {
      return t(title);
    },
    get description() {
      return description === undefined ? undefined : t(description);
    },
    get action() {
      return action === undefined ? undefined : t(action);
    },
    timeout,
  };
}

export function ToastsSection(): JSX.Element {
  const feed = createToastFeed();
  const queued = signal<ToastSpec[]>([]);
  return (
    <View class="flex-col gap-3">
      <View class="flex-row flex-wrap gap-2">
        <Button
          variant="primary"
          onPress={() => feed.push(spec({ title: "overlays.toasts.saved", description: "overlays.toasts.saved_detail" }, 4000))}
        >
          {t("overlays.toasts.save")}
        </Button>
        <Button
          variant="outline"
          onPress={() =>
            feed.push(
              spec({ title: "overlays.toasts.sync_failed", description: "overlays.toasts.sync_detail", action: "overlays.toasts.retry" }, null),
            )
          }
        >
          {t("overlays.toasts.sync")}
        </Button>
        <Button variant="outline" onPress={() => feed.push(spec({ title: "overlays.toasts.sent" }, 3000))}>
          {t("overlays.toasts.announce")}
        </Button>
      </View>
      <StatusLine>{queueLine(queued().map((toast) => toast.message))}</StatusLine>
      <ToastHost feed={feed} inline onQueue={(next) => queued.set(next)} />
    </View>
  );
}
