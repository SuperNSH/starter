import { cleanup, effect, platform, safeArea, signal, Text, untracked, View, Image, token } from "nsh";
import { Toast, ToastManager, ToastStack } from "nsh/base";
import type { ToastEntry } from "nsh/base";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "./Button";
import { toastGround } from "./Glass";
import { svgUri, CLOSE } from "./Icons";
import { STATUS_BAR, tabBarRoom } from "./Layout";
import * as design from "./Design";
import { GlassPanel } from "./LiquidGlass";
import { usePace } from "./Motion";
import { Caption } from "./Text";
import { createWindowHosts } from "./WindowHosts";

const TICK = 50;

export interface ToastSpec {
  message: string;
  description?: string;
  action?: string;
  run?: () => void;
  timeout?: number | null;
}

export interface ToastFeed {
  push: (spec: ToastSpec) => void;
  take: () => ToastSpec[];
  listen: (drain: () => void) => void;
}

export function createToastFeed(): ToastFeed {
  const queue: ToastSpec[] = [];
  const hosts = createWindowHosts<() => void>();
  return {
    push: (spec) => {
      queue.push(spec);
      hosts.current()?.();
    },
    take: () => (queue.length === 0 ? [] : untracked(() => queue.splice(0))),
    listen: hosts.join,
  };
}

const shared = createToastFeed();

export function notify(message: string): void {
  shared.push({ message });
}

export function notifyWithAction(message: string, label: string, onPress: () => void): void {
  shared.push({ message, action: label, run: onPress });
}

function floor(): number {
  return safeArea().bottom + (platform.desktop ? STATUS_BAR : tabBarRoom()) + design.space.sm;
}

export interface ToastHostProps {
  feed?: ToastFeed;
  inline?: boolean;
  onQueue?: (queued: ToastSpec[]) => void;
}

export function ToastHost(props: ToastHostProps): JSX.Element {
  const manager = new ToastManager();
  const shown = signal<ToastEntry[]>([]);
  const expanded = signal(false);
  const feed = props.feed ?? shared;
  const specs = new Map<string, ToastSpec>();
  let nextId = 0;
  const specOf = (id: string): ToastSpec => specs.get(id) ?? { message: "" };

  const sync = () => {
    const ids = manager.entries().map((entry) => entry.id);
    for (const id of specs.keys()) if (!ids.includes(id)) specs.delete(id);
    shown.set(manager.visible(design.layout.toastVisible));
    props.onQueue?.(ids.map(specOf));
  };
  const drain = () => {
    const items = feed.take();
    if (items.length === 0) return;
    for (const item of items) {
      nextId += 1;
      specs.set(String(nextId), item);
      manager.push(String(nextId), null, { timeout: item.timeout === undefined ? design.motion.toastTimeout : item.timeout });
    }
    sync();
  };
  const dismiss = (id: string) => {
    manager.dismiss(id);
    sync();
  };

  feed.listen(drain);
  cleanup(() => manager.dispose());
  drain();
  effect(() => {
    if (shown().length === 0) return;
    const timer = setInterval(() => {
      if (manager.advance(expanded()).changed) sync();
    }, TICK);
    return () => clearInterval(timer);
  });

  const stack = () => (
    <ToastStack
      placement="bottomCenter"
      class="w-full max-w-[340px]"
      onExpandedChange={(e) => expanded.set(e.expanded)}
      onCancel={() => {
        const newest = shown()
          .slice()
          .reverse()
          .find((entry) => entry.status !== "ending");
        if (newest) dismiss(newest.id);
      }}
    >
      <Each of={shown()} key={(entry) => entry.id}>
        {(entry) => (
          <ToastItem
            entry={entry}
            spec={specOf(entry().id)}
            dismiss={() => dismiss(entry().id)}
            run={() => {
              specOf(entry().id).run?.();
              dismiss(entry().id);
            }}
          />
        )}
      </Each>
    </ToastStack>
  );

  return (
    <If
      when={!props.inline}
      else={stack()}
    >
      {() => (
        <View class="absolute left-0 right-0 items-center px-4" style={{ bottom: floor(), pointerEvents: "box-none" }}>
          {stack()}
        </View>
      )}
    </If>
  );
}

interface ToastItemProps {
  entry: () => ToastEntry;
  spec: ToastSpec;
  dismiss: () => void;
  run: () => void;
}

function ToastItem(props: ToastItemProps): JSX.Element {
  const data = () => props.spec;
  const label = () => (data().description ? `${data().message}. ${data().description}` : data().message);
  const pace = usePace();
  return (
    <Toast
      transitionStatus={props.entry().status}
      accessibilityLabel={label()}
      accessibilityLiveRegion="polite"
      onDismissRequest={props.dismiss}
      class="flex-col gap-2 rounded-(--radius-overlay) border border-border px-4 py-3 shadow-overlay transition-all ease-out"
      style={{ ...toastGround(), transitionDuration: pace("fast") }}
      swipingClass="transition-none"
      startingClass="opacity-0"
      endingClass="opacity-0"
    >
      <GlassPanel surface="toast" />
      <View class="flex-row items-center justify-between gap-2">
        <View class="flex-1 flex-col gap-1">
          <Text class="text-sm font-medium text-card-foreground">{data().message}</Text>
          <If when={data().description !== undefined}>
            <Caption>{data().description ?? ""}</Caption>
          </If>
        </View>
        <If when={platform.desktop}>
          <Button testID="toast-close" variant="ghost" size="small" name={t("ui.toast.dismiss")} onPress={props.dismiss}>
            <Image src={svgUri(CLOSE)} style={{ width: design.icon.small, height: design.icon.small, tintColor: token("muted-foreground") }} />
          </Button>
        </If>
      </View>
      <If when={!platform.desktop}>
        <Caption>{t("ui.toast.swipe_to_dismiss")}</Caption>
      </If>
      <If when={data().action !== undefined}>
        <Button variant="secondary" size="small" onPress={props.run}>
          {data().action}
        </Button>
      </If>
    </Toast>
  );
}
