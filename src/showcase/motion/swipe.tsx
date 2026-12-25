import { LayoutAnimation, View, createAnimatedValue, signal } from "nsh";
import type { PanEvent, Signal } from "nsh";
import { t } from "nsh/i18n";
import type { TranslationKey } from "nsh/i18n";
import { Button } from "../../ui/Button";
import { Body, RowLabel } from "../../ui/Text";
import { hugOnDesktop } from "../../ui/Style";
import { ApiLine, MotionSection, said } from "./parts";
import type { Said } from "./parts";
import * as design from "../../ui/Design";

const OPEN = 96;
const FLING_AWAY = -180;
const OPEN_HALF = -48;

export type Settle = "dismiss" | "open" | "recover";

export function settling(projected: number, cancelled: boolean): Settle {
  if (cancelled) return "recover";
  if (projected < FLING_AWAY) return "dismiss";
  if (projected < OPEN_HALF) return "open";
  return "recover";
}

export interface Task {
  id: number;
  title: string;
  key: TranslationKey;
}

export const TASKS: Task[] = [
  { id: 1, title: "Alpha", key: "motion.swipe.task.alpha" },
  { id: 2, title: "Beta", key: "motion.swipe.task.beta" },
  { id: 3, title: "Gamma", key: "motion.swipe.task.gamma" },
  { id: 4, title: "Delta", key: "motion.swipe.task.delta" },
];

function note(log: Signal<Said[]>, entry: Said): void {
  log.set([entry, ...log()].slice(0, 3));
}

function dismiss(task: Task, rows: Signal<Task[]>, log: Signal<Said[]>): void {
  LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
  rows.set(rows().filter((row) => row.id !== task.id));
  note(log, said(() => t("motion.swipe.dismissed", { title: t(task.key) })));
}

function SwipeRow(props: { task: Task; rows: Signal<Task[]>; log: Signal<Said[]> }) {
  const x = createAnimatedValue(0);
  const onPanEnd = (e: PanEvent) => {
    const projected = (e.value?.x ?? 0) + e.velocity.x * 0.2;
    const settle = settling(projected, e.cancelled);
    if (settle === "dismiss") {
      dismiss(props.task, props.rows, props.log);
      return;
    }
    const to = settle === "open" ? -OPEN : 0;
    note(
      props.log,
      said(() => t(to === 0 ? "motion.swipe.recovered" : "motion.swipe.opened", { title: t(props.task.key) })),
    );
    void x.spring(to, { velocity: e.velocity.x });
  };
  return (
    <View class="overflow-hidden rounded-(--radius-control)">
      <Button
        variant="danger"
        class="absolute bottom-0 right-0 top-0"
        style={{ width: OPEN, paddingHorizontal: 0 }}
        onPress={() => dismiss(props.task, props.rows, props.log)}
        name={t("motion.swipe.delete_task", { title: t(props.task.key) })}
        focusVisibleStyle={{ outlineOffset: design.focus.inset }}
      >
        {t("motion.swipe.delete")}
      </Button>
      <View
        testID={props.task.title}
        class="flex-row items-center rounded-(--radius-control) border border-border bg-card"
        style={{ height: design.height.rowTall, paddingLeft: design.space.lg, paddingRight: design.space.lg, gap: design.space.md, transform: [{ translateX: x }] }}
        pan={{ x }}
        onPanEnd={onPanEnd}
      >
        <View class="rounded-full bg-primary" style={{ width: 10, height: 10 }} />
        <RowLabel class="text-card-foreground">{t(props.task.key)}</RowLabel>
      </View>
    </View>
  );
}

function logLine(log: Said[]): string {
  if (log.length === 0) return t("motion.swipe.nothing");
  return log.map((entry) => entry.text()).join(" · ");
}

export function SwipeRows() {
  const rows = signal<Task[]>(TASKS.slice());
  const log = signal<Said[]>([]);
  const restore = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    rows.set(TASKS.slice());
  };
  return (
    <MotionSection title={t("motion.swipe.title")}>
      <View class="flex-col gap-3">
        <Each of={rows()} key={(task) => task.id}>
          {(task) => <SwipeRow task={task()} rows={rows} log={log} />}
        </Each>
        <If when={rows().length < TASKS.length}>
          <Button variant="secondary" size="small" class={hugOnDesktop()} onPress={restore}>
            {t("motion.swipe.restore")}
          </Button>
        </If>
        <View testID="swipe-log">
          <Body>{logLine(log())}</Body>
        </View>
        <ApiLine label={t("motion.swipe.api")} api="pan={{ x }} + onPanEnd" />
      </View>
    </MotionSection>
  );
}
