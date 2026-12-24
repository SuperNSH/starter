import { Toast, ToastManager, ToastStack } from "nsh/base";
import type { ToastEntry } from "nsh/base";
import { Image, Text, View, cleanup, effect, signal, token } from "nsh";
import type { Accessor, JSX } from "nsh";
import { t, type TranslationKey } from "nsh/i18n";
import { Button } from "../../../ui/Button";
import { CLOSE, svgUri } from "../../../ui/Icons";
import { toastGround } from "../../../ui/Glass";
import { readSaid, sayWith } from "../said";
import { Caption, StatusLine } from "./common";
import * as design from "../../../ui/Design";
import { GlassPanel } from "../../../ui/LiquidGlass";

const LIMIT = 3;
const TICK = 50;

interface ToastData {
  title: TranslationKey;
  description: TranslationKey | null;
  action: TranslationKey | null;
}

function queueLine(titles: TranslationKey[]): string {
  if (titles.length === 0) return t("overlays.toasts.queue_empty");
  return readSaid(sayWith("overlays.toasts.queue", titles.map((key) => t(key)).join(" → ")));
}

function toastLabel(data: ToastData): string {
  return data.description ? t(data.title) + ". " + t(data.description) : t(data.title);
}

export function ToastsSection(): JSX.Element {
  const manager = new ToastManager();
  cleanup(() => manager.dispose());
  const shown = signal<ToastEntry[]>([]);
  const titles = signal<TranslationKey[]>([]);
  const expanded = signal(false);
  const sync = () => {
    shown.set(manager.visible(LIMIT));
    titles.set(manager.entries().map((entry) => (entry.value as ToastData).title));
  };
  effect(() => {
    if (shown().length === 0) return;
    const timer = setInterval(() => {
      if (manager.advance(expanded()).changed) sync();
    }, TICK);
    return () => clearInterval(timer);
  });
  let nextId = 0;
  const push = (data: ToastData, timeout: number | null) => {
    nextId += 1;
    manager.push(String(nextId), data, { timeout });
    sync();
  };
  const dismiss = (id: string) => {
    manager.dismiss(id);
    sync();
  };
  return (
    <View class="flex-col gap-3">
      <View class="flex-row flex-wrap gap-2">
        <Button
          variant="primary"
          onPress={() =>
            push({ title: "overlays.toasts.saved", description: "overlays.toasts.saved_detail", action: null }, 4000)
          }
        >
          {t("overlays.toasts.save")}
        </Button>
        <Button
          variant="outline"
          onPress={() =>
            push(
              { title: "overlays.toasts.sync_failed", description: "overlays.toasts.sync_detail", action: "overlays.toasts.retry" },
              null,
            )
          }
        >
          {t("overlays.toasts.sync")}
        </Button>
        <Button variant="outline" onPress={() => push({ title: "overlays.toasts.sent", description: null, action: null }, 3000)}>
          {t("overlays.toasts.announce")}
        </Button>
      </View>
      <Caption note="overlays.toasts.note" />
      <StatusLine>{queueLine(titles())}</StatusLine>
      <ToastStack
        placement="bottomCenter"
        class="w-[340px]"
        onExpandedChange={(e) => expanded.set(e.expanded)}
        onCancel={() => {
          const row = shown()
            .slice()
            .reverse()
            .find((entry) => entry.status !== "ending");
          if (row) dismiss(row.id);
        }}
      >
        <Each of={shown()} key={(entry) => entry.id}>
          {(entry) => <ToastCard entry={entry} dismiss={dismiss} />}
        </Each>
      </ToastStack>
    </View>
  );
}

interface ToastCardProps {
  entry: Accessor<ToastEntry>;
  dismiss: (id: string) => void;
}

function ToastCard(props: ToastCardProps): JSX.Element {
  const data = props.entry().value as ToastData;
  return (
    <Toast
      transitionStatus={props.entry().status}
      accessibilityLabel={toastLabel(data)}
      onDismissRequest={() => props.dismiss(props.entry().id)}
      class="flex-row items-center gap-3 rounded-xl border border-border px-4 py-3 shadow-lg transition-all duration-200"
      style={toastGround()}
      swipingClass="transition-none"
      startingClass="opacity-0 translate-y-4"
      endingClass="opacity-0 scale-95"
    >
      <GlassPanel surface="toast" />
      <View class="flex-1 flex-col gap-1">
        <Text class="text-sm font-medium text-card-foreground">{t(data.title)}</Text>
        {data.description ? <Text class="text-xs text-muted-foreground">{t(data.description)}</Text> : null}
      </View>
      {data.action ? (
        <Button variant="outline" size="small" onPress={() => props.dismiss(props.entry().id)}>
          {t(data.action)}
        </Button>
      ) : null}
      <Button testID="toast-close" variant="ghost" size="small" name={t("ui.toast.dismiss")} onPress={() => props.dismiss(props.entry().id)}>
        <Image src={svgUri(CLOSE)} style={{ width: design.icon.toastClose, height: design.icon.toastClose, tintColor: token("muted-foreground") }} />
      </Button>
    </Toast>
  );
}
