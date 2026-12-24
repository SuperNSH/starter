import { View, Text, createMotion, signal } from "nsh";
import type { Signal } from "nsh";
import { t } from "nsh/i18n";
import { focusRing } from "../../ui/Button";
import { ApiLine, MotionSection } from "./parts";
import * as design from "../../ui/Design";

const ROUTES = [
  { title: "Route A — alpha", key: "motion.transitions.route_a", hint: "motion.transitions.leave_left" },
  { title: "Route B — beta", key: "motion.transitions.route_b", hint: "motion.transitions.leave_right" },
] as const;

function Pane(props: { index: 0 | 1; route: Signal<number> }) {
  const forward = props.index === 0;
  const next = 1 - props.index;
  const motion = createMotion({ enter: forward ? "fadeInRight" : "fadeInLeft" });
  const leave = () => {
    const exit = forward ? "fadeOutLeft" : "fadeOutRight";
    void (async () => {
      await motion.play(exit);
      props.route.set(next);
    })();
  };
  const route = ROUTES[props.index];
  return (
    <View
      style={[motion.style, { height: 120 }]}
      class="items-center justify-center gap-1 rounded-(--radius) bg-secondary"
      onPress={leave}
      activeStyle={{ opacity: design.demo.cardPress.active }}
      hoverStyle={{ opacity: design.demo.cardPress.hover }}
      focusVisibleStyle={focusRing()}
      role="button"
      accessibilityLabel={route.title}
    >
      <Text class="font-semibold text-secondary-foreground" style={{ fontSize: 17 }}>
        {t(route.key)}
      </Text>
      <Text class="text-muted-foreground" style={{ fontSize: design.demo.text.caption }}>
        {t(route.hint)}
      </Text>
    </View>
  );
}

export function RouteFlip() {
  const route = signal(0);
  return (
    <MotionSection title={t("motion.transitions.title")} subtitle={t("motion.transitions.subtitle")}>
      <View class="flex-col gap-3">
        <If when={route() === 0}>
          <Pane index={0} route={route} />
        </If>
        <If when={route() === 1}>
          <Pane index={1} route={route} />
        </If>
        <ApiLine label={t("motion.transitions.api")} api="motion().entering / play" />
      </View>
    </MotionSection>
  );
}
