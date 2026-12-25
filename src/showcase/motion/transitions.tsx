import { View, createMotion, signal } from "nsh";
import type { Signal } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../ui/Button";
import { Stage } from "../../ui/Layout";
import { SectionTitle } from "../../ui/Text";
import { ApiLine, MotionSection } from "./parts";

const ROUTES = [
  { key: "motion.transitions.route_a", hint: "motion.transitions.leave_left" },
  { key: "motion.transitions.route_b", hint: "motion.transitions.leave_right" },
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
    <Stage class="items-center justify-center gap-3" style={[motion.style, { height: 120 }]}>
      <SectionTitle>{t(route.key)}</SectionTitle>
      <Button variant="secondary" size="small" name={t(route.key)} onPress={leave}>
        {t(route.hint)}
      </Button>
    </Stage>
  );
}

export function RouteFlip() {
  const route = signal(0);
  return (
    <MotionSection title={t("motion.transitions.title")}>
      <View class="flex-col gap-3">
        <If when={route() === 0}>
          <Pane index={0} route={route} />
        </If>
        <If when={route() === 1}>
          <Pane index={1} route={route} />
        </If>
        <ApiLine label={t("motion.transitions.api")} api="createMotion({ enter }).play" />
      </View>
    </MotionSection>
  );
}
