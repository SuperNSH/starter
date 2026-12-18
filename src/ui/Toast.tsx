import { cleanup, effect, signal, Text, untracked } from "nsh";
import { Toast, ToastManager, ToastStack } from "nsh/base";
import type { ToastEntry } from "nsh/base";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "./Button";
import { toastGround } from "./Glass";
import { classes } from "./Style";

const TICK = 50;
const TIMEOUT = 5000;
const VISIBLE = 3;

interface Queued {
  message: string;
  action: string | null;
  run: (() => void) | null;
}

interface ToastData {
  message: string;
  action: string | null;
}

// The queue is plain module state on purpose: ui declares no signal (the contract's rule 3), and a
// mounted host drains it; what no host has taken yet waits for the next one.
const queue: Queued[] = [];
const actions = new Map<string, () => void>();
const hosts = new Set<() => void>();
let nextId = 0;

export function notify(message: string): void {
  enqueue({ message, action: null, run: null });
}

export function notifyWithAction(message: string, label: string, onPress: () => void): void {
  enqueue({ message, action: label, run: onPress });
}

function enqueue(item: Queued): void {
  queue.push(item);
  for (const drain of hosts) drain();
}

export function ToastHost(): JSX.Element {
  const manager = new ToastManager();
  const shown = signal<ToastEntry[]>([]);
  const expanded = signal(false);

  const sync = () => {
    const mounted = new Set(manager.entries().map((entry) => entry.id));
    for (const id of actions.keys()) if (!mounted.has(id)) actions.delete(id);
    shown.set(manager.visible(VISIBLE));
  };
  const drain = () => {
    if (queue.length === 0) return;
    const items = untracked(() => queue.splice(0));
    for (const item of items) {
      nextId += 1;
      const id = String(nextId);
      if (item.run) actions.set(id, item.run);
      const data: ToastData = { message: item.message, action: item.action };
      manager.push(id, data, { timeout: TIMEOUT });
    }
    sync();
  };

  hosts.add(drain);
  cleanup(() => {
    hosts.delete(drain);
    manager.dispose();
  });
  drain();
  effect(() => {
    if (shown().length === 0) return;
    const timer = setInterval(() => {
      if (manager.advance(expanded()).changed) sync();
    }, TICK);
    return () => clearInterval(timer);
  });

  return (
    <ToastStack placement="bottomCenter" class="w-[340px]" onExpandedChange={(e) => expanded.set(e.expanded)}>
      <Each of={shown()} key={(entry) => entry.id}>
        {(entry) => (
          <ToastItem
            entry={entry}
            dismiss={() => manager.dismiss(entry().id)}
            run={() => {
              const run = actions.get(entry().id);
              if (run) run();
              manager.dismiss(entry().id);
            }}
          />
        )}
      </Each>
    </ToastStack>
  );
}

interface ToastItemProps {
  entry: () => ToastEntry;
  dismiss: () => void;
  run: () => void;
}

function ToastItem(props: ToastItemProps): JSX.Element {
  const data = () => (props.entry().value as ToastData | null) ?? { message: "", action: null };
  return (
    <Toast
      transitionStatus={props.entry().status}
      accessibilityLabel={data().message}
      onDismissRequest={props.dismiss}
      class="flex-col rounded-xl border border-border px-4 py-3 shadow-lg transition-all duration-200"
      style={toastGround()}
      swipingClass="transition-none"
      startingClass="opacity-0 translate-y-4"
      endingClass="opacity-0 scale-95"
    >
      <Text class="text-sm font-medium text-card-foreground">{data().message}</Text>
      <Text class="text-xs text-muted-foreground">{t("ui.toast.swipe_to_dismiss")}</Text>
      <If when={data().action !== null}>
        <Button variant="secondary" size="small" onPress={props.run}>
          {data().action}
        </Button>
      </If>
    </Toast>
  );
}
