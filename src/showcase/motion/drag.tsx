import { LayoutAnimation, Text, View, createAnimatedValue, signal, token } from "nsh";
import type { PanEvent, Signal } from "nsh";
import { t } from "nsh/i18n";
import { ApiLine, MotionSection, roundAway } from "./parts";
import * as design from "../../ui/Design";

const ROW = 64;
const ITEMS = [
  { name: "One", key: "motion.drag.item.one" },
  { name: "Two", key: "motion.drag.item.two" },
  { name: "Three", key: "motion.drag.item.three" },
  { name: "Four", key: "motion.drag.item.four" },
] as const;

export function rowsMoved(dy: number, cancelled: boolean): number {
  return cancelled ? 0 : roundAway(dy / ROW);
}

export function moveWithin(order: number[], slot: number, steps: number): number | null {
  const from = order.indexOf(slot);
  if (from < 0) return null;
  const to = Math.min(Math.max(from + steps, 0), order.length - 1);
  return to !== from ? to : null;
}

function orderLine(order: number[]): string {
  return order.map((slot) => t(ITEMS[slot].key)).join(" · ");
}

function DragRow(props: { slot: number; order: Signal<number[]>; dragging: Signal<number | null> }) {
  const y = createAnimatedValue(0);
  const dragged = () => props.dragging() === props.slot;
  const onPanEnd = (e: PanEvent) => {
    props.dragging.set(null);
    const steps = rowsMoved(e.translation.y, e.cancelled);
    const to = steps !== 0 ? moveWithin(props.order(), props.slot, steps) : null;
    if (to !== null) {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.spring);
      const next = props.order().filter((slot) => slot !== props.slot);
      next.splice(to, 0, props.slot);
      props.order.set(next);
    }
    void y.spring(0);
  };
  return (
    <View class="justify-center" style={{ height: ROW }}>
      <View
        testID={ITEMS[props.slot].name}
        class="flex-row items-center rounded-(--radius) border bg-secondary"
        style={{
          height: design.demo.motionRow.height,
          paddingLeft: design.demo.motionRow.side,
          paddingRight: design.demo.motionRow.side,
          gap: design.demo.motionRow.gap,
          transform: [{ translateY: y }],
          borderColor: dragged() ? token("primary") : token("border"),
        }}
        pan={{ y }}
        onPanStart={(_: PanEvent) => props.dragging.set(props.slot)}
        onPanEnd={onPanEnd}
      >
        <View style={{ gap: 3 }}>
          {[0, 1, 2].map(() => (
            <View style={{ width: 16, height: 2, borderRadius: 1, backgroundColor: token("muted-foreground") }} />
          ))}
        </View>
        <Text class="font-medium text-secondary-foreground" style={{ fontSize: design.demo.text.row }}>
          {t(ITEMS[props.slot].key)}
        </Text>
      </View>
    </View>
  );
}

export function DropReorder() {
  const order = signal<number[]>([0, 1, 2, 3]);
  const dragging = signal<number | null>(null);
  return (
    <MotionSection title={t("motion.drag.title")} subtitle={t("motion.drag.subtitle")}>
      <View class="flex-col gap-2">
        <Each of={order()} key={(slot) => slot}>
          {(slot) => <DragRow slot={slot()} order={order} dragging={dragging} />}
        </Each>
        <View testID="drop-order">
          <Text class="text-sm text-foreground">{t("motion.drag.order", { order: orderLine(order()) })}</Text>
        </View>
        <ApiLine label={t("motion.drag.api")} api="pan_values(None, Some(&y)) + on_pan_end" />
      </View>
    </MotionSection>
  );
}
