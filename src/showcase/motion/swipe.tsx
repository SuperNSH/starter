import { LayoutAnimation, Text, View, createAnimatedValue, signal } from "nsh";
import type { PanEvent, Signal } from "nsh";
import { t } from "nsh/i18n";
import type { TranslationKey } from "nsh/i18n";
import { Button, focusRing } from "../../ui/Button";
import { hugOnDesktop } from "../../ui/Style";
import { destructiveForeground } from "../../ui/Tokens";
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
    <View class="overflow-hidden rounded-(--radius)">
      <View
        class="absolute bottom-0 right-0 top-0 items-center justify-center bg-destructive"
        style={{ width: OPEN }}
        onPress={() => dismiss(props.task, props.rows, props.log)}
        role="button"
        accessibilityLabel={`Delete ${props.task.title}`}
        activeStyle={{ opacity: 0.7 }}
        hoverStyle={{ opacity: design.opacity.buttonHover }}
        focusVisibleStyle={focusRing()}
      >
        <Text class="font-semibold" style={{ fontSize: design.demo.text.caption, color: destructiveForeground() }}>
          {t("motion.swipe.delete")}
        </Text>
      </View>
      <View
        testID={props.task.title}
        class="flex-row items-center rounded-(--radius) border border-border bg-card"
        style={{ height: design.demo.motionRow.height, paddingLeft: design.demo.motionRow.side, paddingRight: design.demo.motionRow.side, gap: design.demo.motionRow.gap, transform: [{ translateX: x }] }}
        pan={{ x }}
        onPanEnd={onPanEnd}
      >
        <View class="rounded-full bg-primary" style={{ width: 10, height: 10 }} />
        <Text class="font-medium text-card-foreground" style={{ fontSize: design.demo.text.row }}>
          {t(props.task.key)}
        </Text>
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
    <MotionSection title={t("motion.swipe.title")} subtitle={t("motion.swipe.subtitle")}>
      <View class="flex-col gap-2.5">
        <Each of={rows()} key={(task) => task.id}>
          {(task) => <SwipeRow task={task()} rows={rows} log={log} />}
        </Each>
        <If when={rows().length < TASKS.length}>
          <Button variant="secondary" size="small" name="Restore rows" class={hugOnDesktop()} onPress={restore}>
            {t("motion.swipe.restore")}
          </Button>
        </If>
        <View testID="swipe-log">
          <Text class="text-sm text-foreground">{logLine(log())}</Text>
        </View>
        <ApiLine label={t("motion.swipe.api")} api="pan_values(Some(&x), None) + on_pan_end" />
      </View>
    </MotionSection>
  );
}
