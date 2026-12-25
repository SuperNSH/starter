import { Animated, Easing, Text, View, createAnimatedValue, reduceMotion, signal, token } from "nsh";
import type { Signal } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../ui/Button";
import { ApiLine, MotionSection, Row, StatusLine, said } from "./parts";
import type { Said } from "./parts";

const TRAVEL = 36;
const CHARTS = ["chart-1", "chart-2", "chart-3", "chart-4"] as const;

export function Composites(props: { calm: Signal<boolean> }) {
  const status = signal<Said>(said(() => t("motion.status.idle")));
  const instantNow = (done: () => string): boolean => {
    const on = props.calm() || reduceMotion();
    if (on) status.set(said(done));
    return on;
  };
  const ys = [0, 0, 0, 0].map(() => createAnimatedValue(0));
  const knob = createAnimatedValue(0);
  const pulse = createAnimatedValue(1);
  const stagger = Animated.stagger(
    90,
    ys.map((y) => Animated.timing(y, { toValue: 0, duration: 380, easing: Easing.out(Easing.quad) })),
  );
  const jump = Animated.sequence([
    Animated.timing(knob, { toValue: TRAVEL * 4, duration: 320, easing: "easeOut" }),
    Animated.spring(knob, { toValue: 0 }),
  ]);
  const blink = Animated.keyframes(pulse, { keyframes: [1, 0.25, 1], duration: 700, iterations: 2 });
  const runStagger = () => {
    if (instantNow(() => t("motion.composite.stagger_instant"))) {
      ys.forEach((y) => y.set(0));
      return;
    }
    ys.forEach((y) => y.set(TRAVEL));
    const end = stagger.start();
    void (async () => {
      const { finished } = await end;
      status.set(said(() => t(finished ? "motion.composite.stagger_finished" : "motion.composite.stagger_interrupted")));
    })();
  };
  const runJump = () => {
    if (instantNow(() => t("motion.composite.sequence_instant"))) {
      knob.set(0);
      return;
    }
    const end = jump.start();
    void (async () => {
      const { finished } = await end;
      status.set(said(() => t(finished ? "motion.composite.sequence_finished" : "motion.composite.sequence_interrupted")));
    })();
  };
  const runBlink = () => {
    if (instantNow(() => t("motion.composite.keyframes_instant"))) {
      pulse.set(1);
      return;
    }
    const end = blink.start();
    void (async () => {
      const { finished } = await end;
      status.set(said(() => t(finished ? "motion.composite.keyframes_finished" : "motion.composite.keyframes_interrupted")));
    })();
  };
  return (
    <MotionSection title={t("motion.composite.title")}>
      <View class="flex-col gap-3">
        <View class="flex-row flex-wrap items-start gap-4">
          <View class="flex-row items-start overflow-hidden" style={{ gap: 12, height: TRAVEL + 20 }}>
            {ys.map((y, i) => (
              <View
                class="rounded-full"
                style={{ width: 20, height: 20, backgroundColor: token(CHARTS[i]), transform: [{ translateY: y }] }}
              />
            ))}
          </View>
          <View class="rounded-full bg-muted" style={{ width: TRAVEL * 4 + 24, height: 20 }}>
            <View
              class="absolute rounded-full bg-primary"
              style={{ left: 2, top: 2, width: 16, height: 16, transform: [{ translateX: knob }] }}
            />
          </View>
          <View class="items-center justify-center rounded-full bg-primary" style={{ width: 28, height: 28, opacity: pulse }}>
            <Text class="text-xs font-semibold text-primary-foreground">3</Text>
          </View>
        </View>
        <Row>
          <Button variant="secondary" size="small" onPress={runStagger}>
            {t("motion.composite.stagger")}
          </Button>
          <Button variant="secondary" size="small" onPress={runJump}>
            {t("motion.composite.sequence")}
          </Button>
          <Button variant="secondary" size="small" name={t("motion.composite.pulse_name")} onPress={runBlink}>
            {t("motion.composite.pulse")}
          </Button>
          <StatusLine testId="composite-status" status={status} />
        </Row>
        <ApiLine label={t("motion.composite.api")} api="Animated.sequence / stagger / keyframes" />
      </View>
    </MotionSection>
  );
}
